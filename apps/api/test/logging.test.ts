import Fastify, { type FastifyInstance } from "fastify";
import { afterAll, describe, expect, it } from "vitest";
import { z } from "zod";
import { buildApp } from "../src/app.js";
import { applyApiRules, defineRoute } from "../src/http/api-rules.js";
import { loggerOptions, REDACT_PATHS } from "../src/logging.js";
import { SAME_SITE, TEST_ORIGIN } from "./same-site.js";

/**
 * THE REDACTION GATE. Sends requests full of made-up secrets through the real app with its real
 * logger, captures every log line, and fails if any secret or network address shows up.
 *
 * A probe route logs the worst things a careless future route might log by hand: the whole
 * body, the headers, the PIN, the family code, the address. The canary at the bottom runs the
 * same probe with redaction switched off and expects the secrets to appear, which proves the
 * probe really writes them and this test would notice.
 */

const SECRETS = {
  pin: "PIN-482916",
  familyCode: "CODE-K7QX-M3PZ-W9RT",
  cookie: "COOKIE-sess-5f1e9a",
  authorization: "AUTH-bearer-77c2",
  setCookie: "SETCOOKIE-sess-0b3d",
  token: "TOKEN-a81f",
  sqlValue: "SQLVALUE-d4e5",
};
const ADDRESS = "203.0.113.77"; // documentation-only address range (RFC 5737)

function probeRoutes(scope: FastifyInstance): void {
  defineRoute(scope, {
    method: "POST",
    url: "/api/test/probe",
    body: z.strictObject({ pin: z.string(), familyCode: z.string() }),
    response: z.strictObject({ ok: z.literal(true) }),
    handler: ({ body, request, reply }) => {
      void reply.header("set-cookie", `session=${SECRETS.setCookie}`);
      request.log.info(
        {
          body: request.body,
          headers: request.headers,
          pin: body.pin,
          familyCode: body.familyCode,
          code: body.familyCode,
          ip: request.ip,
          remoteAddress: request.ip,
          token: SECRETS.token,
          reply: { headers: reply.getHeaders() },
          nested: { pin: body.pin, cookie: request.headers.cookie, family_code: body.familyCode },
        },
        "probe",
      );
      return { ok: true as const };
    },
  });
  defineRoute(scope, {
    method: "GET",
    url: "/api/test/db-crash",
    response: z.strictObject({ ok: z.literal(true) }),
    handler: () => {
      // Shaped like a Drizzle query error, whose message quotes the SQL and its values.
      const error = Object.assign(
        new Error(`Failed query: insert into accounts values ($1)\nparams: ${SECRETS.sqlValue}`),
        {
          name: "DrizzleQueryError",
          query: "insert into accounts values ($1)",
          params: [SECRETS.sqlValue],
          cause: Object.assign(new Error(`Key (code_lookup)=(${SECRETS.sqlValue}) exists`), {
            code: "23505",
            severity: "ERROR",
            detail: `Key (code_lookup)=(${SECRETS.sqlValue}) already exists.`,
            constraint: "accounts_code_lookup_key",
          }),
        },
      );
      throw error;
    },
  });
}

async function exercise(app: FastifyInstance): Promise<void> {
  const headers = {
    ...SAME_SITE,
    cookie: `session=${SECRETS.cookie}`,
    authorization: `Bearer ${SECRETS.authorization}`,
    "x-forwarded-for": ADDRESS,
  };
  const probe = await app.inject({
    method: "POST",
    url: "/api/test/probe?code=" + SECRETS.familyCode,
    headers,
    remoteAddress: ADDRESS,
    payload: { pin: SECRETS.pin, familyCode: SECRETS.familyCode },
  });
  // The query string is not allowed here, so this is refused (400) after logging nothing secret.
  expect(probe.statusCode).toBe(400);
  const probeOk = await app.inject({
    method: "POST",
    url: "/api/test/probe",
    headers,
    remoteAddress: ADDRESS,
    payload: { pin: SECRETS.pin, familyCode: SECRETS.familyCode },
  });
  expect(probeOk.statusCode).toBe(200);
  // Refused because of an unknown field: the body must not be logged on the error path either.
  await app.inject({
    method: "POST",
    url: "/api/test/probe",
    headers,
    remoteAddress: ADDRESS,
    payload: { pin: SECRETS.pin, familyCode: SECRETS.familyCode, extra: SECRETS.token },
  });
  const crash = await app.inject({
    method: "GET",
    url: "/api/test/db-crash",
    headers,
    remoteAddress: ADDRESS,
  });
  expect(crash.statusCode).toBe(500);
}

function capture(): { lines: string[]; stream: { write: (line: string) => void } } {
  const lines: string[] = [];
  return { lines, stream: { write: (line: string) => lines.push(line) } };
}

describe("logs never carry secrets, bodies or network addresses", () => {
  const { lines, stream } = capture();
  const app = buildApp({
    LOG_LEVEL: "info",
    logStream: stream,
    appOrigin: TEST_ORIGIN,
    routes: probeRoutes,
  });
  afterAll(async () => {
    await app.close();
  });

  it("writes real log lines, and none holds a secret or address", async () => {
    await exercise(app);
    const output = lines.join("");
    expect(lines.length).toBeGreaterThan(8);
    expect(output).toContain('"msg":"probe"');
    expect(output).toContain("[redacted]");
    for (const [name, secret] of Object.entries(SECRETS)) {
      expect(output, `${name} reached the log`).not.toContain(secret);
    }
    expect(output, "a network address reached the log").not.toContain(ADDRESS);
    expect(output).not.toContain("127.0.0.1");
    expect(output).not.toMatch(/"(remoteAddress|remotePort|ip)":"(?!\[redacted\])/);
  });

  it("request lines carry only method, path, status, duration and a random request ID", () => {
    const parsed = lines.map((line) => JSON.parse(line) as Record<string, unknown>);
    const requestLines = parsed.filter(
      (l) => l.msg === "incoming request" || l.msg === "request completed",
    );
    expect(requestLines.length).toBeGreaterThan(0);
    for (const line of requestLines) {
      expect(String(line.reqId)).toMatch(/^[0-9a-f-]{36}$/);
      if (line.req !== undefined)
        expect(Object.keys(line.req as object).sort()).toEqual(["method", "url"]);
      if (line.res !== undefined) expect(Object.keys(line.res as object)).toEqual(["statusCode"]);
    }
  });

  it("the database error was logged without its message or values, but with its SQLSTATE", () => {
    const crashLine = lines.find((l) => l.includes("request failed"));
    expect(crashLine).toBeDefined();
    expect(crashLine).toContain('"sqlState":"23505"');
    expect(crashLine).toContain("accounts_code_lookup_key");
    expect(crashLine).not.toContain("insert into");
  });
});

describe("canary: the probe is real", () => {
  it("with redaction switched off, the same requests DO leak, so the test above can fail", async () => {
    const { lines, stream } = capture();
    const options = loggerOptions({ level: "info", stream });
    const unsafe = Fastify({ logger: { ...(options as object), redact: [] } });
    applyApiRules(unsafe);
    probeRoutes(unsafe);
    await exercise(unsafe);
    await unsafe.close();
    const output = lines.join("");
    expect(output).toContain(SECRETS.pin);
    expect(output).toContain(SECRETS.familyCode);
    expect(output).toContain(SECRETS.cookie);
    expect(output).toContain(ADDRESS);
  });

  it("the redaction list names every secret the data map rules out", () => {
    for (const path of ["pin", "familyCode", "headers", "cookie", "authorization", "body", "ip"]) {
      expect(REDACT_PATHS).toContain(path);
    }
  });
});

describe("a real sign-up, sign-in and sign-out leave no PIN, code, token or cookie in any log line", () => {
  it("logs at the most detailed level and finds none of them", async () => {
    const { normalizeFamilyCode } = await import("@tummy/shared");
    const { codeLookup } = await import("../src/auth/family-code.js");
    const { sessionIdHash } = await import("../src/auth/sessions.js");
    const auth = await import("./auth/helpers.js");
    const { lines, stream } = capture();
    const t = await auth.authTestApp({ app: { LOG_LEVEL: "trace", logStream: stream } });
    try {
      const pin = "593082";
      const up = await t.app.inject({
        method: "POST",
        url: "/api/auth/sign-up/finish",
        headers: SAME_SITE,
        payload: { pin },
      });
      expect(up.statusCode).toBe(201);
      const familyCode = up.json<{ familyCode: string }>().familyCode;
      const firstToken = auth.sessionToken(up) ?? "";
      const accountId = await auth.accountIdFor(t.raw, familyCode);
      if (accountId) t.made.push(accountId);

      const signIn = await auth.signIn(
        t,
        familyCode.toLowerCase(),
        pin,
        auth.cookieHeader(firstToken),
      );
      const token = auth.sessionToken(signIn) ?? "";
      expect(signIn.statusCode).toBe(200);
      expect((await auth.signIn(t, familyCode, "730518")).statusCode).toBe(401);
      expect((await auth.signIn(t, "2345-6789-ABCD", pin)).statusCode).toBe(401);
      expect((await auth.me(t, token)).statusCode).toBe(200);
      await t.app.inject({
        method: "POST",
        url: "/api/auth/sign-out-everywhere",
        headers: {
          origin: "https://evil.example",
          "x-tummy-request": "1",
          ...auth.cookieHeader(token),
        },
      });
      const again = auth.sessionToken(await auth.signIn(t, familyCode, pin)) ?? "";
      const del = await t.app.inject({
        method: "DELETE",
        url: "/api/me",
        headers: { ...SAME_SITE, ...auth.cookieHeader(again) },
        payload: { pin },
      });
      expect(del.statusCode).toBe(200);

      const output = lines.join("");
      expect(lines.length).toBeGreaterThan(10);
      const normalized = normalizeFamilyCode(familyCode);
      const secrets = {
        pin,
        familyCode,
        normalizedCode: normalized,
        lowercaseCode: normalized.toLowerCase(),
        firstToken,
        token,
        again,
        tokenHash: sessionIdHash(token),
        codeLookup: codeLookup(auth.TEST_SECRET, normalized),
        cookieName: "__Host-tummy_session",
      };
      for (const [name, secret] of Object.entries(secrets)) {
        expect(secret.length, name).toBeGreaterThan(5);
        expect(output, `${name} reached the log`).not.toContain(secret);
      }
      expect(output).not.toContain("127.0.0.1");
    } finally {
      await t.close();
    }
  });
});

describe("a real owner sign-up, sign-in, password change, reset and helper leave no email, password, link or name in any log line", () => {
  it("logs at the most detailed level and finds none of them", async () => {
    const { memoryMailer } = await import("../src/auth/mail.js");
    const { sessionIdHash } = await import("../src/auth/sessions.js");
    const auth = await import("./auth/helpers.js");
    const { lines, stream } = capture();
    const mailer = memoryMailer();
    const t = await auth.authTestApp({ mailer, app: { LOG_LEVEL: "trace", logStream: stream } });
    const post = (url: string, payload: object | undefined, token?: string) =>
      t.app.inject({
        method: "POST",
        url,
        headers: { ...SAME_SITE, ...(token ? auth.cookieHeader(token) : {}) },
        ...(payload === undefined ? {} : { payload }),
      });
    try {
      // Made up for this run, each on the reserved .test domain or plainly not a real person.
      const email = `log-gate-${String(Date.now())}@example.test`;
      const password = "velvet canyon marble seventeen";
      const newPassword = "amber lighthouse falcon thirty";
      const resetPassword = "silver orchard compass eighty";
      const helperName = "Zephyrine";

      const up = await post("/api/auth/owner/sign-up", { email, password });
      expect(up.statusCode, up.body).toBe(201);
      const familyCode = up.json<{ familyCode: string }>().familyCode;
      const firstToken = auth.sessionToken(up) ?? "";
      const accountId = await auth.accountIdFor(t.raw, familyCode);
      if (accountId) t.made.push(accountId);

      expect(
        (
          await post("/api/auth/owner/sign-in", {
            email,
            password: "not the right password at all",
          })
        ).statusCode,
      ).toBe(401);
      const signIn = await post("/api/auth/owner/sign-in", {
        email: email.toUpperCase(),
        password,
      });
      expect(signIn.statusCode, signIn.body).toBe(200);
      const token = auth.sessionToken(signIn) ?? "";

      const changed = await post(
        "/api/me/password",
        { currentPassword: password, newPassword },
        token,
      );
      expect(changed.statusCode, changed.body).toBe(200);

      const pin = auth.okPin();
      expect((await post("/api/family/pin", { pin }, token)).statusCode).toBe(200);
      const helper = await post(
        "/api/caregivers",
        { name: helperName, relationship: "grandparent" },
        token,
      );
      expect(helper.statusCode, helper.body).toBe(200);

      expect((await post("/api/auth/password/forgot", { email })).statusCode).toBe(200);
      const deadline = Date.now() + 5000;
      while (!mailer.sent.some((m) => m.to === email)) {
        if (Date.now() > deadline) throw new Error("no reset email arrived");
        await new Promise((resolve) => setTimeout(resolve, 10));
      }
      const resetToken =
        /#token=([A-Za-z0-9_-]{43})/.exec(
          mailer.sent.find((m) => m.to === email)?.text ?? "",
        )?.[1] ?? "";
      const reset = await post("/api/auth/password/reset", {
        token: resetToken,
        password: resetPassword,
      });
      expect(reset.statusCode, reset.body).toBe(200);

      const output = lines.join("");
      expect(lines.length).toBeGreaterThan(10);
      const secrets = {
        email,
        emailLocalPart: email.split("@")[0] ?? "",
        password,
        newPassword,
        resetPassword,
        helperName,
        pin,
        familyCode,
        firstToken,
        token,
        tokenHash: sessionIdHash(token),
        resetToken,
      };
      for (const [name, secret] of Object.entries(secrets)) {
        expect(secret.length, name).toBeGreaterThan(5);
        expect(output, `${name} reached the log`).not.toContain(secret);
      }
      expect(output).not.toContain("127.0.0.1");
    } finally {
      await t.close();
    }
  });

  it("hides the owner's secrets and personal details when a route logs them on purpose", async () => {
    const owner = {
      email: "zephyrine-logs@example.test",
      name: "Zephyrine",
      currentPassword: "OLD-quiet harbor lantern",
      newPassword: "NEW-quiet harbor lantern",
    };
    async function logWith(redact?: string[]): Promise<string> {
      const { lines, stream } = capture();
      const options = loggerOptions({ level: "info", stream });
      const app = Fastify({ logger: redact ? { ...(options as object), redact } : options });
      await app.ready();
      app.log.info({ ...owner, body: { ...owner } }, "owner probe");
      await app.close();
      return lines.join("");
    }
    const safe = await logWith();
    expect(safe).toContain('"msg":"owner probe"');
    for (const [field, value] of Object.entries(owner)) {
      expect(safe, `${field} reached the log`).not.toContain(value);
    }
    // Canary: with redaction off the same line does carry them, so the check above can fail.
    const unsafe = await logWith([]);
    for (const value of Object.values(owner)) expect(unsafe).toContain(value);
  });

  it("the redaction list names the owner's secrets and personal details", () => {
    for (const path of ["password", "currentPassword", "newPassword", "email", "name", "token"]) {
      expect(REDACT_PATHS).toContain(path);
    }
  });
});

// A request refused for the general limit leaves one warning: the route, never the address the
// limit counted. This is what shows a 429 in the browser tests' log (the API runs at "warn").
describe("a request refused for the rate limit", () => {
  const { lines, stream } = capture();
  const app = buildApp({
    LOG_LEVEL: "warn",
    logStream: stream,
    appOrigin: TEST_ORIGIN,
    rateLimit: { max: 1, timeWindowMs: 60_000 },
  });
  afterAll(async () => {
    await app.close();
  });

  it("logs one warning per route per window, naming the route and not the address", async () => {
    await app.inject({ method: "GET", url: "/api/health", remoteAddress: ADDRESS });
    for (let i = 0; i < 5; i += 1) {
      const refused = await app.inject({
        method: "GET",
        url: "/api/health",
        remoteAddress: ADDRESS,
      });
      expect(refused.statusCode).toBe(429);
    }
    const warnings = lines
      .map((line) => JSON.parse(line) as Record<string, unknown>)
      .filter((l) => l.msg === "rate limit reached");
    expect(warnings).toHaveLength(1);
    expect(warnings[0]?.route).toBe("/api/health");
    expect(lines.join("")).not.toContain(ADDRESS);
  });
});

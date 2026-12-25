import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { apiErrorSchema } from "@tummy/shared";
import { buildApp } from "../../src/app.js";
import { TEST_ORIGIN } from "../same-site.js";
import {
  accountRow,
  authTestApp,
  cookieHeader,
  me,
  signUp,
  type AuthTestApp,
  type SignedUp,
} from "./helpers.js";

/**
 * Threat model #5: another site must not be able to make a signed-in phone change anything.
 * Every state-changing route, sign-in and sign-up included, is refused with 403 when the Origin
 * is missing or foreign, or the custom header is missing, and it is refused before any work.
 */

let t: AuthTestApp;
let acct: SignedUp;
/**
 * Every route the app itself registers, collected as it is added, so a route added later is
 * covered here without anyone having to remember to list it.
 */
const registered: { method: string; url: string }[] = [];
beforeAll(async () => {
  t = await authTestApp({
    // This file sends every state-changing route several times; the general limit (300 a minute)
    // is not what it tests, and the real limits have their own tests.
    app: { rateLimit: { max: 100_000, timeWindowMs: 60_000 } },
  });
  // Routes are added when the app first starts (the first request), so the hook sees them all.
  t.app.addHook("onRoute", (route) => {
    for (const method of [route.method].flat()) registered.push({ method, url: route.url });
  });
  acct = await signUp(t);
});
afterAll(async () => {
  await t.close();
});

const listed = (pin: string, code: string) =>
  [
    { method: "POST", url: "/api/auth/sign-up/start" },
    { method: "POST", url: "/api/auth/sign-up/finish", payload: { pin: "593082" } },
    { method: "POST", url: "/api/auth/sign-in/start" },
    {
      method: "POST",
      url: "/api/auth/sign-in/finish",
      payload: { familyCode: code, pin: "000001" },
    },
    { method: "POST", url: "/api/auth/sign-out" },
    { method: "POST", url: "/api/auth/sign-out-everywhere" },
    { method: "DELETE", url: "/api/me", payload: { pin } },
    // Unknown addresses are refused the same way, before the 404.
    { method: "POST", url: "/api/nothing-here", payload: { a: 1 } },
    { method: "PUT", url: "/api/me", payload: { a: 1 } },
  ] as const;

/** A made-up value for each path parameter, so the address matches the route. */
function fillParams(url: string): string {
  return url
    .replace(":provider", "google")
    .replace(/:[A-Za-z]+/g, "00000000-0000-4000-8000-000000000000");
}

/**
 * The listed routes (with real-looking bodies), then every other state-changing route the app
 * registered, sent with no body: the check runs before the body is read, so none is needed.
 */
function routes(pin: string, code: string): { method: string; url: string; payload?: object }[] {
  const all: { method: string; url: string; payload?: object }[] = [...listed(pin, code)];
  const seen = new Set(all.map((r) => `${r.method} ${r.url}`));
  for (const { method, url } of registered) {
    if (SAFE_METHODS.includes(method)) continue;
    const filled = fillParams(url);
    if (seen.has(`${method} ${filled}`)) continue;
    seen.add(`${method} ${filled}`);
    all.push({ method, url: filled });
  }
  return all;
}
const SAFE_METHODS = ["GET", "HEAD", "OPTIONS"];

describe("the list of routes is taken from the app itself", () => {
  it("holds every state-changing route, from sign-in to logs, caregivers, family and study", () => {
    const sent = routes(acct.pin, acct.familyCode).map((r) => `${r.method} ${r.url}`);
    for (const expected of [
      "POST /api/auth/owner/sign-up",
      "POST /api/auth/owner/sign-in",
      "POST /api/auth/owner/add",
      "POST /api/auth/password/forgot",
      "POST /api/auth/password/reset",
      "POST /api/auth/providers/google/link",
      "POST /api/me/password",
      "POST /api/family/pin",
      "POST /api/family/code/rotate",
      "PUT /api/logs/00000000-0000-4000-8000-000000000000",
      "POST /api/caregivers",
      "POST /api/study/events",
    ]) {
      expect(sent, expected).toContain(expected);
    }
    expect(sent.every((r) => !/^(GET|HEAD|OPTIONS) /.test(r))).toBe(true);
  });
});

const badHeaders: [string, Record<string, string>][] = [
  ["a foreign Origin", { origin: "https://evil.example", "x-tummy-request": "1" }],
  ["a look-alike Origin", { origin: `${TEST_ORIGIN}.evil.example`, "x-tummy-request": "1" }],
  [
    "the right host on another scheme",
    { origin: TEST_ORIGIN.replace("http:", "https:"), "x-tummy-request": "1" },
  ],
  ["Origin null", { origin: "null", "x-tummy-request": "1" }],
  ["no Origin", { "x-tummy-request": "1" }],
  ["no custom header", { origin: TEST_ORIGIN }],
  ["a wrong custom header value", { origin: TEST_ORIGIN, "x-tummy-request": "yes" }],
];

describe("cross-site requests are refused before any work", () => {
  for (const [label, headers] of badHeaders) {
    it(`${label}: every state-changing route answers 403 and nothing changes`, async () => {
      const accountsBefore = await t.raw.query<{ n: number }>(
        "SELECT count(*)::int AS n FROM accounts",
      );
      const auditBefore = await t.raw.query<{ n: number }>(
        "SELECT count(*)::int AS n FROM audit_events",
      );
      const checks = { ...t.hasher.counts };

      for (const route of routes(acct.pin, acct.familyCode)) {
        const res = await t.app.inject({
          method: route.method as "POST",
          url: route.url,
          headers: { ...headers, ...cookieHeader(acct.token) },
          ...(route.payload === undefined ? {} : { payload: route.payload }),
        });
        expect(res.statusCode, `${route.method} ${route.url}`).toBe(403);
        expect(apiErrorSchema.parse(res.json()).error.code).toBe("forbidden");
        expect(res.headers["set-cookie"]).toBeUndefined();
      }

      // No account made, no attempt counted, no PIN checked, no event written, still signed in.
      const accountsAfter = await t.raw.query<{ n: number }>(
        "SELECT count(*)::int AS n FROM accounts",
      );
      const auditAfter = await t.raw.query<{ n: number }>(
        "SELECT count(*)::int AS n FROM audit_events",
      );
      expect(accountsAfter.rows[0]).toEqual(accountsBefore.rows[0]);
      expect(auditAfter.rows[0]).toEqual(auditBefore.rows[0]);
      expect(t.hasher.counts).toEqual(checks);
      expect((await accountRow(t.raw, acct.accountId))?.failed_attempts).toBe(0);
      expect((await me(t, acct.token)).statusCode).toBe(200);
    });
  }

  it("reading is not blocked by a foreign Origin (no CORS headers are ever sent, so a foreign page cannot read the answer)", async () => {
    const res = await t.app.inject({
      method: "GET",
      url: "/api/me",
      headers: { origin: "https://evil.example", ...cookieHeader(acct.token) },
    });
    expect(res.statusCode).toBe(200);
    expect(res.headers["access-control-allow-origin"]).toBeUndefined();
    expect(res.headers["access-control-allow-credentials"]).toBeUndefined();
  });

  it("with no origin configured, every state-changing request is refused (fails closed)", async () => {
    const app = buildApp();
    const res = await app.inject({
      method: "POST",
      url: "/api/anything",
      headers: { origin: TEST_ORIGIN, "x-tummy-request": "1" },
      payload: {},
    });
    expect(res.statusCode).toBe(403);
    await app.close();
  });
});

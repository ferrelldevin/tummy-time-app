import { randomUUID } from "node:crypto";
import type { LightMyRequestResponse } from "fastify";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { meResponseSchema } from "@tummy/shared";
import { deriveKeys, subjectLookup } from "../../src/auth/keys.js";
import { OIDC_COOKIE, OIDC_COOKIE_MAX_AGE_MS, oidcService } from "../../src/auth/oidc.js";
import { SESSION_COOKIE } from "../../src/auth/sessions.js";
import { SAME_SITE } from "../same-site.js";
import { startFakeIssuer, type FakeIssuer } from "./fake-issuer.js";
import {
  accountIdFor,
  authTestApp,
  cookieHeader,
  fakeClock,
  me,
  okPin,
  sessionToken,
  signIn,
  signUp,
  TEST_SECRET,
  type AuthTestApp,
} from "./helpers.js";

/**
 * "Sign in with Google" (ADR 0014) end to end against a local stand-in issuer: the API's start
 * route, the issuer's token endpoint and ID token, and the callback. Microsoft runs the same
 * code with another issuer, so Google stands for both. Every value is made up.
 */

let t: AuthTestApp;
let issuer: FakeIssuer;
beforeAll(async () => {
  issuer = await startFakeIssuer();
  t = await authTestApp({
    oidc: {
      google: {
        issuer: issuer.issuer,
        clientId: issuer.clientId,
        clientSecret: issuer.clientSecret,
        // Tests only: the stand-in issuer runs on plain http on 127.0.0.1.
        allowInsecureRequests: true,
      },
    },
  });
});
afterAll(async () => {
  await t.close();
  await issuer.close();
});

function cookieValue(res: LightMyRequestResponse, name: string): string | undefined {
  const cookie = res.cookies.find((c) => c.name === name);
  return cookie && cookie.value !== "" ? cookie.value : undefined;
}

interface Started {
  location: URL;
  oidcCookie: string;
  state: string;
  nonce: string;
  codeChallenge: string;
}
/** Linking starts with a POST from the owner's signed-in app (ADR 0018), a sign-in with a GET. */
function startRequest(
  mode: "sign-in" | "link" | "again" | undefined,
  sessionToken?: string,
  password?: string,
) {
  if (mode === "link") {
    return t.app.inject({
      method: "POST",
      url: "/api/auth/providers/google/link",
      headers: { ...SAME_SITE, ...(sessionToken ? cookieHeader(sessionToken) : {}) },
      payload: password === undefined ? {} : { password },
    });
  }
  return t.app.inject({
    method: "GET",
    url: `/api/auth/providers/google/start${mode ? `?mode=${mode}` : ""}`,
    headers: sessionToken ? cookieHeader(sessionToken) : {},
  });
}
async function start(mode?: "sign-in" | "link" | "again", sessionToken?: string): Promise<Started> {
  const res = await startRequest(mode, sessionToken);
  expect(res.statusCode, res.body).toBe(mode === "link" ? 200 : 303);
  const location = new URL(
    mode === "link" ? res.json<{ location: string }>().location : String(res.headers.location),
  );
  const oidcCookie = cookieValue(res, OIDC_COOKIE);
  if (oidcCookie === undefined) throw new Error("no round-trip cookie");
  const param = (name: string) => location.searchParams.get(name) ?? "";
  return {
    location,
    oidcCookie,
    state: param("state"),
    nonce: param("nonce"),
    codeChallenge: param("code_challenge"),
  };
}
function callback(query: Record<string, string>, cookies: Record<string, string>) {
  const cookie = Object.entries(cookies)
    .map(([k, v]) => `${k}=${v}`)
    .join("; ");
  return t.app.inject({
    method: "GET",
    url: `/api/auth/providers/google/callback?${new URLSearchParams(query).toString()}`,
    headers: cookie ? { cookie } : {},
  });
}
/** A full round trip as a person who signs in at the issuer with this account number. */
async function roundTrip(
  subject: string,
  options: { mode?: "sign-in" | "link" | "again"; session?: string } = {},
) {
  const s = await start(options.mode, options.session);
  const code = issuer.issue({ subject, nonce: s.nonce, codeChallenge: s.codeChallenge });
  return callback(
    { code, state: s.state },
    {
      [OIDC_COOKIE]: s.oidcCookie,
      ...(options.session ? { [SESSION_COOKIE]: options.session } : {}),
    },
  );
}
/** The family a provider account belongs to, so close() removes it. */
async function remember(subject: string): Promise<void> {
  const lookup = subjectLookup(deriveKeys(TEST_SECRET), "google", issuer.issuer, subject);
  const { rows } = await t.raw.query<{ account_id: string }>(
    "SELECT l.account_id FROM login_identities i JOIN logins l ON l.id = i.login_id WHERE i.subject_lookup = $1",
    [lookup],
  );
  for (const row of rows) t.made.push(row.account_id);
}
async function meOf(token: string) {
  return meResponseSchema.parse((await me(t, token)).json());
}

describe("starting a sign-in", () => {
  it("sends the browser to the issuer with PKCE, a state, a nonce and only the openid scope", async () => {
    const s = await start();
    expect(s.location.origin).toBe(issuer.issuer);
    expect(s.location.pathname).toBe("/authorize");
    const p = s.location.searchParams;
    expect(p.get("scope")).toBe("openid");
    expect(p.get("response_type")).toBe("code");
    expect(p.get("code_challenge_method")).toBe("S256");
    expect(p.get("prompt")).toBe("select_account");
    expect(p.get("client_id")).toBe(issuer.clientId);
    expect(p.get("redirect_uri")).toMatch(/\/api\/auth\/providers\/google\/callback$/);
    expect(s.state).toMatch(/^[A-Za-z0-9_-]{20,}$/);
    expect(s.nonce).toMatch(/^[A-Za-z0-9_-]{20,}$/);
    // The verifier stays in the signed cookie; only its hash goes to the issuer.
    expect(s.location.href).not.toContain("code_verifier");
  });

  it("sends back to the sign-in page for a provider that is not set up", async () => {
    const res = await t.app.inject({ method: "GET", url: "/api/auth/providers/microsoft/start" });
    expect(res.statusCode).toBe(303);
    expect(res.headers.location).toBe("/sign-in?signin=not-allowed");
    expect(cookieValue(res, OIDC_COOKIE)).toBeUndefined();
  });

  it("never starts linking from a plain address, even for the owner", async () => {
    const subject = randomUUID();
    const owner = sessionToken(await roundTrip(subject)) ?? "";
    await remember(subject);
    for (const headers of [{}, cookieHeader(owner)]) {
      const res = await t.app.inject({
        method: "GET",
        url: "/api/auth/providers/google/start?mode=link",
        headers,
      });
      expect(res.headers.location).toBe("/account?signin=not-allowed");
      expect(cookieValue(res, OIDC_COOKIE)).toBeUndefined();
    }
  });

  it("only lets the signed-in owner start linking", async () => {
    expect((await startRequest("link")).statusCode).toBe(401);
    const family = await signUp(t);
    const refused = await startRequest("link", family.token);
    expect(refused.statusCode).toBe(403);
    expect(cookieValue(refused, OIDC_COOKIE)).toBeUndefined();
  });
});

describe("finishing a sign-in", () => {
  it("a new account number makes a family with an owner who has no password", async () => {
    const subject = randomUUID();
    const res = await roundTrip(subject);
    await remember(subject);
    expect(res.statusCode).toBe(303);
    expect(res.headers.location).toBe("/sign-in?signin=new-family");
    const token = sessionToken(res) ?? "";
    expect(await meOf(token)).toMatchObject({
      role: "owner",
      pinSet: false,
      ownerSignIn: { email: false, providers: ["google"] },
    });
    // The round-trip cookie is used once and cleared.
    expect(res.cookies.find((c) => c.name === OIDC_COOKIE)?.value).toBe("");

    // The same account number again signs in to the same family.
    const again = await roundTrip(subject);
    expect(again.headers.location).toBe("/sign-in?signin=signed-in");
    expect((await meOf(sessionToken(again) ?? "")).phonesSignedIn).toBe(2);
  });

  it.each([
    ["the state does not match", { state: "wrong-state-value-000000000" }],
    ["the issuer refuses the code", { code: "not-a-real-code" }],
  ])("fails when %s, and signs no one in", async (_label, change) => {
    const s = await start();
    const code = issuer.issue({
      subject: randomUUID(),
      nonce: s.nonce,
      codeChallenge: s.codeChallenge,
    });
    const res = await callback(
      { code, state: s.state, ...change },
      { [OIDC_COOKIE]: s.oidcCookie },
    );
    expect(res.headers.location).toBe("/sign-in?signin=failed");
    expect(cookieValue(res, SESSION_COOKIE)).toBeUndefined();
  });

  it.each([
    ["a different nonce", { nonce: "another-nonce-value-00000000" }],
    ["a different audience", { audience: "someone-elses-client" }],
  ])("fails when the ID token has %s", async (_label, tamper) => {
    const s = await start();
    const code = issuer.issue({
      subject: randomUUID(),
      nonce: s.nonce,
      codeChallenge: s.codeChallenge,
      tamper,
    });
    const res = await callback({ code, state: s.state }, { [OIDC_COOKIE]: s.oidcCookie });
    expect(res.headers.location).toBe("/sign-in?signin=failed");
    expect(cookieValue(res, SESSION_COOKIE)).toBeUndefined();
  });

  it("fails without the round-trip cookie, with a changed one, or one from another round trip", async () => {
    const s = await start();
    const other = await start();
    const code = issuer.issue({
      subject: randomUUID(),
      nonce: s.nonce,
      codeChallenge: s.codeChallenge,
    });
    const before = issuer.tokenRequests;
    for (const cookies of [
      {},
      { [OIDC_COOKIE]: `${s.oidcCookie}x` },
      { [OIDC_COOKIE]: other.oidcCookie },
    ]) {
      const res = await callback({ code, state: s.state }, cookies);
      expect(res.headers.location).toBe("/sign-in?signin=failed");
      expect(cookieValue(res, SESSION_COOKIE)).toBeUndefined();
    }
    // None reaches the issuer: no cookie, a broken signature, or another round trip's state.
    expect(issuer.tokenRequests).toBe(before);
  });

  it("fails when the round trip took longer than 10 minutes", async () => {
    const s = await start();
    const code = issuer.issue({
      subject: randomUUID(),
      nonce: s.nonce,
      codeChallenge: s.codeChallenge,
    });
    t.clock.advance(OIDC_COOKIE_MAX_AGE_MS + 1000);
    const res = await callback({ code, state: s.state }, { [OIDC_COOKIE]: s.oidcCookie });
    expect(res.headers.location).toBe("/sign-in?signin=failed");
  });

  it("refuses a query field no provider sends", async () => {
    const res = await callback(
      { code: "x", state: "y", redirect: "https://evil.example.test" },
      {},
    );
    expect(res.statusCode).toBe(400);
  });
});

describe("linking a provider to an owner with a password", () => {
  const password = "quiet harbor lantern ninety";
  async function passwordOwner(): Promise<string> {
    const email = `link-${randomUUID()}@example.test`;
    const res = await t.app.inject({
      method: "POST",
      url: "/api/auth/owner/sign-up",
      headers: SAME_SITE,
      payload: { email, password },
    });
    expect(res.statusCode, res.body).toBe(201);
    const accountId = await accountIdFor(t.raw, res.json<{ familyCode: string }>().familyCode);
    if (accountId !== undefined) t.made.push(accountId);
    return sessionToken(res) ?? "";
  }

  it("adds Google as a second way in", async () => {
    const owner = await passwordOwner();
    const subject = randomUUID();
    const res = await roundTrip(subject, { mode: "link", session: owner });
    expect(res.headers.location).toBe("/account?signin=linked");
    expect((await meOf(owner)).ownerSignIn).toEqual({ email: true, providers: ["google"] });
    const signIn = await roundTrip(subject);
    expect(signIn.headers.location).toBe("/sign-in?signin=signed-in");
  });

  it("refuses to link when the phone that comes back is not the owner's", async () => {
    const owner = await passwordOwner();
    // A helper of the owner's family: the owner turns on sharing, and someone signs in with it.
    const pin = okPin();
    const pinSet = await t.app.inject({
      method: "POST",
      url: "/api/family/pin",
      headers: { ...SAME_SITE, ...cookieHeader(owner) },
      payload: { pin },
    });
    expect(pinSet.statusCode, pinSet.body).toBe(200);
    const code = await t.app.inject({
      method: "GET",
      url: "/api/family/code",
      headers: cookieHeader(owner),
    });
    const familyCode = code.json<{ familyCode: string }>().familyCode;
    const helper = sessionToken(await signIn(t, familyCode, pin)) ?? "";
    expect((await meOf(helper)).role).toBe("helper");
    // A phone of a family with no owner at all.
    const family = await signUp(t);
    expect((await meOf(family.token)).role).toBe("family");

    for (const other of [helper, family.token]) {
      // The round trip is started by the owner (start refuses anyone else), but a different
      // phone's session comes back with it.
      const subject = randomUUID();
      const s = await start("link", owner);
      const issued = issuer.issue({ subject, nonce: s.nonce, codeChallenge: s.codeChallenge });
      const res = await callback(
        { code: issued, state: s.state },
        { [OIDC_COOKIE]: s.oidcCookie, [SESSION_COOKIE]: other },
      );
      expect(res.headers.location).toBe("/account?signin=not-allowed");
      const lookup = subjectLookup(deriveKeys(TEST_SECRET), "google", issuer.issuer, subject);
      const { rows } = await t.raw.query(
        "SELECT 1 FROM login_identities WHERE subject_lookup = $1",
        [lookup],
      );
      expect(rows).toHaveLength(0);
    }
    expect((await meOf(owner)).ownerSignIn?.providers).toEqual([]);
    expect((await meOf(family.token)).role).toBe("family");
  });

  it("finishes linking only with the session that started it, never another owner's (ADR 0018)", async () => {
    // Someone with a fresh family of their own starts linking (no password needed yet), then
    // finishes the round trip with a stolen owner cookie in its place.
    const attacker = await passwordOwner();
    const victim = await passwordOwner();
    const subject = randomUUID();
    const s = await start("link", attacker);
    const issued = issuer.issue({ subject, nonce: s.nonce, codeChallenge: s.codeChallenge });
    const res = await callback(
      { code: issued, state: s.state },
      { [OIDC_COOKIE]: s.oidcCookie, [SESSION_COOKIE]: victim },
    );
    expect(res.headers.location).toBe("/account?signin=not-allowed");
    expect((await meOf(victim)).ownerSignIn?.providers).toEqual([]);
    expect((await meOf(attacker)).ownerSignIn?.providers).toEqual([]);
    const lookup = subjectLookup(deriveKeys(TEST_SECRET), "google", issuer.issuer, subject);
    const { rows } = await t.raw.query("SELECT 1 FROM login_identities WHERE subject_lookup = $1", [
      lookup,
    ]);
    expect(rows).toHaveLength(0);
  });

  it("refuses an account number already linked to another family", async () => {
    const subject = randomUUID();
    await roundTrip(subject);
    await remember(subject);
    const owner = await passwordOwner();
    const res = await roundTrip(subject, { mode: "link", session: owner });
    expect(res.headers.location).toBe("/account?signin=already-linked");
    expect((await meOf(owner)).ownerSignIn?.providers).toEqual([]);
  });
});

describe("deleting a family whose owner signs in only with a provider", () => {
  function deleteMe(token: string, payload: object) {
    return t.app.inject({
      method: "DELETE",
      url: "/api/me",
      headers: { ...SAME_SITE, ...cookieHeader(token) },
      payload,
    });
  }

  it("needs a sign-in from the last 10 minutes instead of a password", async () => {
    const subject = randomUUID();
    const token = sessionToken(await roundTrip(subject)) ?? "";
    await remember(subject);
    expect((await deleteMe(token, { password: "anything at all here" })).statusCode).toBe(400);
    t.clock.advance(10 * 60 * 1000 + 1000);
    const stale = await deleteMe(token, {});
    expect(stale.statusCode).toBe(403);
    expect(stale.json<{ error: { code: string } }>().error.code).toBe("sign_in_again");

    const fresh = sessionToken(await roundTrip(subject)) ?? "";
    expect((await deleteMe(fresh, {})).statusCode).toBe(200);
    expect((await me(t, token)).statusCode).toBe(401);
  });
});

describe("signing in again as the owner already on this phone (ADR 0018)", () => {
  const lookupOf = (subject: string) =>
    subjectLookup(deriveKeys(TEST_SECRET), "google", issuer.issuer, subject);

  it("renews the owner's sign-in when the same account comes back, and ends the old one", async () => {
    const subject = randomUUID();
    const owner = sessionToken(await roundTrip(subject)) ?? "";
    await remember(subject);
    const res = await roundTrip(subject, { mode: "again", session: owner });
    expect(res.headers.location).toBe("/account?signin=signed-in-again");
    const renewed = sessionToken(res) ?? "";
    expect(renewed).not.toBe("");
    expect(renewed).not.toBe(owner);
    expect((await meOf(renewed)).role).toBe("owner");
    expect((await me(t, owner)).statusCode).toBe(401);
  });

  it("changes nothing and makes no family when another account comes back", async () => {
    const subject = randomUUID();
    const owner = sessionToken(await roundTrip(subject)) ?? "";
    await remember(subject);
    const before = await meOf(owner);

    // Someone else's account that already has a family, and an account that has none.
    const other = randomUUID();
    await roundTrip(other);
    await remember(other);
    const stranger = randomUUID();
    for (const comesBack of [other, stranger]) {
      const res = await roundTrip(comesBack, { mode: "again", session: owner });
      expect(res.headers.location).toBe("/account?signin=other-account");
      expect(sessionToken(res)).toBeUndefined();
    }
    expect(await meOf(owner)).toEqual(before);
    const { rows } = await t.raw.query("SELECT 1 FROM login_identities WHERE subject_lookup = $1", [
      lookupOf(stranger),
    ]);
    expect(rows).toHaveLength(0);
  });

  it("never starts a round trip that acts for an owner without naming that owner's session", async () => {
    const oidc = oidcService({
      settings: {
        google: {
          issuer: issuer.issuer,
          clientId: issuer.clientId,
          clientSecret: issuer.clientSecret,
          allowInsecureRequests: true,
        },
      },
      appOrigin: "https://app.example.test",
      keys: deriveKeys(TEST_SECRET),
      clock: fakeClock(),
    });
    await expect(oidc.start("google", "again")).rejects.toThrow(/bound/);
    await expect(oidc.start("google", "link")).rejects.toThrow(/bound/);
  });

  it("lets a provider-only owner delete after signing in again, once the old sign-in is stale", async () => {
    const subject = randomUUID();
    const owner = sessionToken(await roundTrip(subject)) ?? "";
    await remember(subject);
    t.clock.advance(10 * 60 * 1000 + 1000);
    const deleteWith = (token: string) =>
      t.app.inject({
        method: "DELETE",
        url: "/api/me",
        headers: { ...SAME_SITE, ...cookieHeader(token) },
        payload: {},
      });
    expect((await deleteWith(owner)).statusCode).toBe(403);
    const again = await roundTrip(subject, { mode: "again", session: owner });
    expect(again.headers.location).toBe("/account?signin=signed-in-again");
    const renewed = sessionToken(again) ?? "";
    expect((await deleteWith(renewed)).statusCode).toBe(200);
    expect((await me(t, owner)).statusCode).toBe(401);
  });

  it("only starts for the owner of a family, never for a helper, a family code or no one", async () => {
    const subject = randomUUID();
    const owner = sessionToken(await roundTrip(subject)) ?? "";
    await remember(subject);
    const pin = okPin();
    const pinSet = await t.app.inject({
      method: "POST",
      url: "/api/family/pin",
      headers: { ...SAME_SITE, ...cookieHeader(owner) },
      payload: { pin },
    });
    expect(pinSet.statusCode, pinSet.body).toBe(200);
    const code = await t.app.inject({
      method: "GET",
      url: "/api/family/code",
      headers: cookieHeader(owner),
    });
    const helper =
      sessionToken(await signIn(t, code.json<{ familyCode: string }>().familyCode, pin)) ?? "";
    expect((await meOf(helper)).role).toBe("helper");
    const family = await signUp(t);
    for (const token of [undefined, family.token, helper]) {
      const res = await startRequest("again", token);
      expect(res.headers.location).toBe("/account?signin=not-allowed");
      expect(cookieValue(res, OIDC_COOKIE)).toBeUndefined();
    }
  });

  it("finishes only with the session that started it", async () => {
    const subject = randomUUID();
    const owner = sessionToken(await roundTrip(subject)) ?? "";
    const second = sessionToken(await roundTrip(subject)) ?? "";
    await remember(subject);
    for (const session of [second, undefined]) {
      const s = await start("again", owner);
      const issued = issuer.issue({ subject, nonce: s.nonce, codeChallenge: s.codeChallenge });
      const res = await callback(
        { code: issued, state: s.state },
        { [OIDC_COOKIE]: s.oidcCookie, ...(session ? { [SESSION_COOKIE]: session } : {}) },
      );
      expect(res.headers.location).toBe("/account?signin=not-allowed");
      expect(sessionToken(res)).toBeUndefined();
    }
  });
});

describe("confirming it is the owner before linking (ADR 0018)", () => {
  const password = "quiet harbor lantern ninety";
  async function passwordOwner(): Promise<string> {
    const res = await t.app.inject({
      method: "POST",
      url: "/api/auth/owner/sign-up",
      headers: SAME_SITE,
      payload: { email: `confirm-${randomUUID()}@example.test`, password },
    });
    expect(res.statusCode, res.body).toBe(201);
    const accountId = await accountIdFor(t.raw, res.json<{ familyCode: string }>().familyCode);
    if (accountId !== undefined) t.made.push(accountId);
    return sessionToken(res) ?? "";
  }
  const code = (res: LightMyRequestResponse) => res.json<{ error: { code: string } }>().error.code;

  it("asks for the password once the sign-in is more than 10 minutes old, and links with it", async () => {
    const owner = await passwordOwner();
    t.clock.advance(10 * 60 * 1000 + 1000);
    const stale = await startRequest("link", owner);
    expect(stale.statusCode).toBe(403);
    expect(code(stale)).toBe("password_needed");
    expect(cookieValue(stale, OIDC_COOKIE)).toBeUndefined();

    const wrong = await startRequest("link", owner, "not the right password at all");
    expect(wrong.statusCode).toBe(401);
    expect(code(wrong)).toBe("sign_in_failed");

    const confirmed = await startRequest("link", owner, password);
    expect(confirmed.statusCode, confirmed.body).toBe(200);
    expect(cookieValue(confirmed, OIDC_COOKIE)).toBeDefined();
    expect(new URL(confirmed.json<{ location: string }>().location).origin).toBe(issuer.issuer);
  });

  it("asks an owner with no password to sign in again, and refuses a password from them", async () => {
    const subject = randomUUID();
    const owner = sessionToken(await roundTrip(subject)) ?? "";
    await remember(subject);
    // Linking the same provider again is refused later, at the callback; starting it is allowed.
    expect((await startRequest("link", owner)).statusCode).toBe(200);
    expect((await startRequest("link", owner, password)).statusCode).toBe(400);
    t.clock.advance(10 * 60 * 1000 + 1000);
    const stale = await startRequest("link", owner);
    expect(stale.statusCode).toBe(403);
    expect(code(stale)).toBe("sign_in_again");
  });

  it("says a provider that is not set up is not available", async () => {
    const owner = await passwordOwner();
    const res = await t.app.inject({
      method: "POST",
      url: "/api/auth/providers/microsoft/link",
      headers: { ...SAME_SITE, ...cookieHeader(owner) },
      payload: {},
    });
    expect(res.statusCode).toBe(404);
    expect(code(res)).toBe("not_available");
  });
});

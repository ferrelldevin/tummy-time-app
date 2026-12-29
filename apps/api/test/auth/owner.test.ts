import { createHash, randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { apiErrorSchema, meResponseSchema, type MeResponse } from "@tummy/shared";
import { LOCK_DURATION_MS, MAX_FAILED_ATTEMPTS } from "../../src/auth/pin-check.js";
import { memoryMailer } from "../../src/auth/mail.js";
import { migratorSettings, rawPool } from "../db/helpers.js";
import { SAME_SITE } from "../same-site.js";
import {
  accountIdFor,
  auditTypes,
  authTestApp,
  cookieHeader,
  me,
  okPin,
  sessionToken,
  signIn,
  signUp,
  type AuthTestApp,
} from "./helpers.js";

/**
 * The owner sign-in (ADR 0014) through the real routes and the real database. Every email,
 * password and code is made up for this run; nothing is sent anywhere (the mailer keeps the
 * messages in memory).
 */

let t: AuthTestApp;
const mailer = memoryMailer();
beforeAll(async () => {
  t = await authTestApp({ mailer });
});
afterAll(async () => {
  await t.close();
});

let emailCounter = 0;
/** A made-up address on the reserved .test domain, different each call. */
function newEmail(): string {
  emailCounter += 1;
  return `owner-${String(Date.now())}-${String(emailCounter)}@example.test`;
}
const PASSWORD = "quiet harbor lantern ninety";
const OTHER_PASSWORD = "copper meadow sparrow eleven";

/** A POST from the app's own page. A route that takes no body gets none. */
function post(url: string, payload: object | undefined, token?: string) {
  return t.app.inject({
    method: "POST",
    url,
    headers: { ...SAME_SITE, ...(token ? cookieHeader(token) : {}) },
    ...(payload === undefined ? {} : { payload }),
  });
}
function get(url: string, token: string) {
  return t.app.inject({ method: "GET", url, headers: cookieHeader(token) });
}
function errorCode(res: { json: () => unknown }): string {
  return apiErrorSchema.parse(res.json()).error.code;
}
async function meOf(token: string): Promise<MeResponse> {
  const res = await me(t, token);
  expect(res.statusCode).toBe(200);
  return meResponseSchema.parse(res.json());
}

interface Owner {
  email: string;
  password: string;
  token: string;
  familyCode: string;
  accountId: string;
}
async function ownerSignUp(email = newEmail(), password = PASSWORD): Promise<Owner> {
  const res = await post("/api/auth/owner/sign-up", { email, password });
  expect(res.statusCode, res.body).toBe(201);
  const familyCode = res.json<{ familyCode: string }>().familyCode;
  const token = sessionToken(res);
  const accountId = await accountIdFor(t.raw, familyCode);
  if (token === undefined || accountId === undefined) throw new Error("no session or account");
  t.made.push(accountId);
  return { email, password, token, familyCode, accountId };
}
function ownerSignIn(email: string, password: string) {
  return post("/api/auth/owner/sign-in", { email, password });
}
/** The owner turns on sharing; returns the PIN. */
async function setPin(owner: Owner, pin = okPin()): Promise<string> {
  const res = await post("/api/family/pin", { pin }, owner.token);
  expect(res.statusCode, res.body).toBe(200);
  return pin;
}
async function helperSignIn(familyCode: string, pin: string): Promise<string> {
  const res = await signIn(t, familyCode, pin);
  expect(res.statusCode, res.body).toBe(200);
  const helper = sessionToken(res);
  if (helper === undefined) throw new Error("no helper session");
  return helper;
}

describe("GET /api/auth/options", () => {
  it("offers email and password always, a reset only with a mail service, no providers unless set", async () => {
    const res = await t.app.inject({ method: "GET", url: "/api/auth/options" });
    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual({ emailPassword: true, providers: [], passwordReset: true });

    const bare = await authTestApp();
    try {
      const plain = await bare.app.inject({ method: "GET", url: "/api/auth/options" });
      expect(plain.json()).toEqual({ emailPassword: true, providers: [], passwordReset: false });
    } finally {
      await bare.close();
    }
  });
});

describe("owner sign-up", () => {
  it("makes a family with an owner session, sharing off until a PIN is chosen", async () => {
    const owner = await ownerSignUp();
    expect(owner.familyCode).toMatch(/^[A-Z0-9]{4} [A-Z0-9]{4} [A-Z0-9]{4}$/);
    expect(await meOf(owner.token)).toEqual({
      signedIn: true,
      phonesSignedIn: 1,
      role: "owner",
      codePhones: 0,
      pinSet: false,
      recoveryCode: false,
      ownerSignIn: { email: true, providers: [] },
      caregiver: null,
    });
    expect(await auditTypes(t.raw, owner.accountId)).toEqual(["sign_up"]);
  });

  it("stores no readable email or password", async () => {
    const owner = await ownerSignUp();
    const { rows } = await t.raw.query<Record<string, unknown>>(
      "SELECT * FROM logins WHERE account_id = $1",
      [owner.accountId],
    );
    const stored = JSON.stringify(rows);
    expect(stored).not.toContain(owner.email);
    expect(stored).not.toContain(owner.email.split("@")[0]);
    expect(stored).not.toContain(owner.password);
    expect(rows[0]?.email_lookup).toMatch(/^[0-9a-f]{64}$/);
    expect(String(rows[0]?.password_hash)).toMatch(/^\$argon2id\$/);
    const account = await t.raw.query<{ code_encrypted: string; pin_hash: string | null }>(
      "SELECT code_encrypted, pin_hash FROM accounts WHERE id = $1",
      [owner.accountId],
    );
    expect(account.rows[0]?.pin_hash).toBeNull();
    expect(account.rows[0]?.code_encrypted).not.toContain(owner.familyCode.replaceAll(" ", ""));
  });

  it("the family code opens nothing before the owner chooses a PIN", async () => {
    const owner = await ownerSignUp();
    const before = t.hasher.counts.dummy;
    const res = await signIn(t, owner.familyCode, okPin());
    expect(res.statusCode).toBe(401);
    expect(errorCode(res)).toBe("sign_in_failed");
    // Treated like an unknown code: the same Argon2id work, so the answer takes as long.
    expect(t.hasher.counts.dummy).toBe(before + 1);
  });

  it("refuses an email that already has a login, whatever its case or spaces", async () => {
    const owner = await ownerSignUp();
    const res = await post("/api/auth/owner/sign-up", {
      email: `  ${owner.email.toUpperCase()} `,
      password: OTHER_PASSWORD,
    });
    expect(res.statusCode).toBe(409);
    expect(errorCode(res)).toBe("email_taken");
  });

  it("refuses short, common or guessable passwords", async () => {
    const email = newEmail();
    const short = await post("/api/auth/owner/sign-up", { email, password: "fourteen chars" });
    expect(short.statusCode).toBe(400);
    for (const password of [
      "aaaaaaaaaaaaaaaaaaaa", // one character repeated
      "my teletummy password", // the app's name
      `${email.split("@")[0] ?? ""}-and-more`, // the email's own name part
      email, // the whole email
    ]) {
      const res = await post("/api/auth/owner/sign-up", { email, password });
      expect(res.statusCode, password).toBe(400);
      expect(errorCode(res), password).toBe("weak_password");
    }
  });
});

describe("owner sign-in", () => {
  it("signs in with the right password, whatever the email's case", async () => {
    const owner = await ownerSignUp();
    const res = await ownerSignIn(owner.email.toUpperCase(), owner.password);
    expect(res.statusCode, res.body).toBe(200);
    const token = sessionToken(res);
    expect(token).toBeDefined();
    expect((await meOf(token ?? "")).role).toBe("owner");
    expect((await auditTypes(t.raw, owner.accountId)).sort()).toEqual(["sign_in", "sign_up"]);
  });

  it("gives the same answer, after the same work, for a wrong password and an unknown email", async () => {
    const owner = await ownerSignUp();
    const wrong = await ownerSignIn(owner.email, OTHER_PASSWORD);
    const dummyBefore = t.hasher.counts.dummy;
    const unknown = await ownerSignIn(newEmail(), PASSWORD);
    expect(wrong.statusCode).toBe(401);
    expect(unknown.statusCode).toBe(401);
    expect(wrong.body).toBe(unknown.body);
    expect(t.hasher.counts.dummy).toBe(dummyBefore + 1);
  });

  it("locks after five wrong passwords, refuses even the right one, and opens after 15 minutes", async () => {
    const owner = await ownerSignUp();
    // As with the PIN: five wrong answers each get "not right", and the fifth sets the lock.
    for (let i = 0; i < MAX_FAILED_ATTEMPTS; i += 1) {
      expect((await ownerSignIn(owner.email, OTHER_PASSWORD)).statusCode).toBe(401);
    }
    const right = await ownerSignIn(owner.email, owner.password);
    expect(right.statusCode).toBe(429);
    expect(errorCode(right)).toBe("account_locked");
    t.clock.advance(LOCK_DURATION_MS + 1000);
    expect((await ownerSignIn(owner.email, owner.password)).statusCode).toBe(200);
    expect(await auditTypes(t.raw, owner.accountId)).toContain("lockout");
  });
});

describe("sharing the family code", () => {
  it("only the owner sees the code; a helper signs in with code and PIN and has fewer rights", async () => {
    const owner = await ownerSignUp();
    const shown = await get("/api/family/code", owner.token);
    expect(shown.statusCode).toBe(200);
    expect(shown.json()).toEqual({ familyCode: owner.familyCode });

    const weak = await post("/api/family/pin", { pin: "123456" }, owner.token);
    expect(weak.statusCode).toBe(400);
    expect(errorCode(weak)).toBe("weak_pin");

    const pin = await setPin(owner);
    expect((await meOf(owner.token)).pinSet).toBe(true);
    const helper = await helperSignIn(owner.familyCode, pin);
    const helperMe = await meOf(helper);
    expect(helperMe.role).toBe("helper");
    expect(helperMe.ownerSignIn).toBeNull();
    expect((await meOf(owner.token)).codePhones).toBe(1);

    // None of the owner's actions work from a helper's phone.
    const refused = [
      await get("/api/family/code", helper),
      await post("/api/family/pin", { pin: okPin() }, helper),
      await post("/api/family/code/rotate", {}, helper),
      await post(
        "/api/me/password",
        { currentPassword: PASSWORD, newPassword: OTHER_PASSWORD },
        helper,
      ),
      await post("/api/auth/owner/add", { email: newEmail(), password: PASSWORD, pin }, helper),
      await post("/api/auth/sign-out-everywhere", undefined, helper),
      await t.app.inject({
        method: "DELETE",
        url: "/api/me",
        headers: { ...SAME_SITE, ...cookieHeader(helper) },
        payload: { pin },
      }),
    ];
    for (const res of refused) {
      expect(res.statusCode, res.body).toBe(403);
    }
    expect(await auditTypes(t.raw, owner.accountId)).toContain("pin_set");
  });

  it("a phone of a family with no owner (family code only) is refused by every owner-only route", async () => {
    // ADR 0014 and threat row 7f: each owner-only route is tested as owner, helper and no-owner
    // family. A "family" session must never count as an owner, even though no owner exists.
    const family = await signUp(t);
    expect((await meOf(family.token)).role).toBe("family");
    const auditBefore = await auditTypes(t.raw, family.accountId);

    const refused = [
      await get("/api/family/code", family.token),
      await post("/api/family/pin", { pin: okPin() }, family.token),
      await post("/api/family/pin", { pin: okPin(), password: PASSWORD }, family.token),
      await post("/api/family/code/rotate", {}, family.token),
      await post("/api/family/code/rotate", { password: PASSWORD }, family.token),
      await post(
        "/api/me/password",
        { currentPassword: PASSWORD, newPassword: OTHER_PASSWORD },
        family.token,
      ),
    ];
    for (const res of refused) {
      expect(res.statusCode, res.body).toBe(403);
      expect(errorCode(res)).toBe("forbidden");
    }

    // Nothing changed: the same code and PIN still sign in, and no event was written.
    expect(await auditTypes(t.raw, family.accountId)).toEqual(auditBefore);
    expect((await signIn(t, family.familyCode, family.pin)).statusCode).toBe(200);
    expect((await me(t, family.token)).statusCode).toBe(200);
  });

  it("a new code signs every helper out; the old code stops working", async () => {
    const owner = await ownerSignUp();
    const pin = await setPin(owner);
    const helper = await helperSignIn(owner.familyCode, pin);
    const res = await post("/api/family/code/rotate", {}, owner.token);
    expect(res.statusCode, res.body).toBe(200);
    const newCode = res.json<{ familyCode: string }>().familyCode;
    expect(newCode).not.toBe(owner.familyCode);
    expect((await me(t, helper)).statusCode).toBe(401);
    expect((await me(t, owner.token)).statusCode).toBe(200);
    expect((await signIn(t, owner.familyCode, pin)).statusCode).toBe(401);
    expect((await signIn(t, newCode, pin)).statusCode).toBe(200);
    expect((await get("/api/family/code", owner.token)).json()).toEqual({ familyCode: newCode });
    expect(await auditTypes(t.raw, owner.accountId)).toContain("code_rotated");
  });

  it("a new PIN or code needs the owner's password once the sign-in is 10 minutes old (ADR 0018)", async () => {
    const owner = await ownerSignUp();
    t.clock.advance(10 * 60 * 1000 + 1000);
    const pin = okPin();
    for (const [url, body] of [
      ["/api/family/pin", { pin }],
      ["/api/family/code/rotate", {}],
    ] as const) {
      const stale = await post(url, body, owner.token);
      expect(stale.statusCode, url).toBe(403);
      expect(errorCode(stale)).toBe("password_needed");
      const wrong = await post(url, { ...body, password: OTHER_PASSWORD }, owner.token);
      expect(wrong.statusCode, url).toBe(401);
      expect(errorCode(wrong)).toBe("sign_in_failed");
      const confirmed = await post(url, { ...body, password: PASSWORD }, owner.token);
      expect(confirmed.statusCode, confirmed.body).toBe(200);
    }
    // Nothing changed on the refused tries: one PIN set, one code made.
    const events = await auditTypes(t.raw, owner.accountId);
    expect(events.filter((e) => e === "pin_set")).toHaveLength(1);
    expect(events.filter((e) => e === "code_rotated")).toHaveLength(1);
    // A fresh sign-in counts as confirming again.
    const again = await ownerSignIn(owner.email, PASSWORD);
    const fresh = sessionToken(again) ?? "";
    expect((await post("/api/family/code/rotate", {}, fresh)).statusCode).toBe(200);
  });

  it("wrong passwords to confirm count toward the lockout", async () => {
    const owner = await ownerSignUp();
    t.clock.advance(10 * 60 * 1000 + 1000);
    for (let i = 0; i < MAX_FAILED_ATTEMPTS; i += 1) {
      await post("/api/family/code/rotate", { password: OTHER_PASSWORD }, owner.token);
    }
    const locked = await post("/api/family/code/rotate", { password: PASSWORD }, owner.token);
    expect(locked.statusCode).toBe(429);
    expect(errorCode(locked)).toBe("account_locked");
  });

  it("a new PIN signs every helper out too", async () => {
    const owner = await ownerSignUp();
    const helper = await helperSignIn(owner.familyCode, await setPin(owner));
    await setPin(owner);
    expect((await me(t, helper)).statusCode).toBe(401);
  });

  it("a family made with the code alone shows its code; one made before ADR 0014 has none to show", async () => {
    const family = await signUp(t);
    const added = await post(
      "/api/auth/owner/add",
      { email: newEmail(), password: PASSWORD, pin: family.pin },
      family.token,
    );
    expect(added.statusCode).toBe(200);
    expect((await get("/api/family/code", sessionToken(added) ?? "")).json()).toEqual({
      familyCode: family.familyCode,
    });

    const older = await signUp(t);
    // Families made before this change have no encrypted code stored.
    await t.raw.query("UPDATE accounts SET code_encrypted = NULL WHERE id = $1", [older.accountId]);
    const owner = newEmail();
    const olderAdded = await post(
      "/api/auth/owner/add",
      { email: owner, password: PASSWORD, pin: older.pin },
      older.token,
    );
    expect(olderAdded.statusCode).toBe(200);
    expect((await get("/api/family/code", sessionToken(olderAdded) ?? "")).json()).toEqual({
      familyCode: null,
    });
  });
});

describe("adding an owner to a family made with the code alone", () => {
  it("saves nothing if a step fails part way: no owner, and this phone keeps its code session", async () => {
    const family = await signUp(t);
    // Make the last write in the step (the audit row) fail, as a real database error would. The
    // migrator user owns the tables, so it can add a trigger; the app user cannot.
    const owner = rawPool(migratorSettings());
    try {
      await owner.query(`
        CREATE OR REPLACE FUNCTION test_fail_owner_added() RETURNS trigger AS $$
        BEGIN
          IF NEW.type = 'owner_added' AND NEW.account_id = '${family.accountId}' THEN
            RAISE EXCEPTION 'test: audit write failed';
          END IF;
          RETURN NEW;
        END $$ LANGUAGE plpgsql;
        CREATE OR REPLACE TRIGGER test_fail_owner_added BEFORE INSERT ON audit_events
          FOR EACH ROW EXECUTE FUNCTION test_fail_owner_added();
      `);
      try {
        const res = await post(
          "/api/auth/owner/add",
          { email: newEmail(), password: PASSWORD, pin: family.pin },
          family.token,
        );
        expect(res.statusCode).toBe(500);
        expect(sessionToken(res)).toBeUndefined();
      } finally {
        await owner.query(`
          DROP TRIGGER IF EXISTS test_fail_owner_added ON audit_events;
          DROP FUNCTION IF EXISTS test_fail_owner_added();
        `);
      }
    } finally {
      // Its own finally, so the pool closes even if adding or dropping the trigger fails.
      await owner.end();
    }
    const logins = await t.raw.query(
      "SELECT count(*)::int AS n FROM logins WHERE account_id = $1",
      [family.accountId],
    );
    expect(logins.rows[0]).toEqual({ n: 0 });
    // The phone is still signed in with the code, so it can simply try again.
    expect((await meOf(family.token)).role).toBe("family");
    const retry = await post(
      "/api/auth/owner/add",
      { email: newEmail(), password: PASSWORD, pin: family.pin },
      family.token,
    );
    expect(retry.statusCode, retry.body).toBe(200);
  });

  it("turns this phone into the owner's; other code phones become helpers", async () => {
    const family = await signUp(t);
    const other = await helperSignIn(family.familyCode, family.pin);
    expect((await meOf(other)).role).toBe("family");

    const email = newEmail();
    const res = await post(
      "/api/auth/owner/add",
      { email, password: PASSWORD, pin: family.pin },
      family.token,
    );
    expect(res.statusCode, res.body).toBe(200);
    expect(res.json()).toEqual({ ownerAdded: true });
    const ownerToken = sessionToken(res);
    if (ownerToken === undefined) throw new Error("no owner session");
    expect((await meOf(ownerToken)).role).toBe("owner");
    expect((await meOf(other)).role).toBe("helper");
    expect((await ownerSignIn(email, PASSWORD)).statusCode).toBe(200);
    expect(await auditTypes(t.raw, family.accountId)).toContain("owner_added");

    // A family has one owner.
    const again = await post(
      "/api/auth/owner/add",
      { email: newEmail(), password: PASSWORD, pin: family.pin },
      ownerToken,
    );
    expect(again.statusCode).toBe(403);
  });

  it("gives this phone a new token: the code session's token stops working", async () => {
    const family = await signUp(t);
    const res = await post(
      "/api/auth/owner/add",
      { email: newEmail(), password: PASSWORD, pin: family.pin },
      family.token,
    );
    expect(res.statusCode, res.body).toBe(200);
    const ownerToken = sessionToken(res);
    expect(ownerToken).toBeDefined();
    expect(ownerToken).not.toBe(family.token);
    expect((await me(t, family.token)).statusCode).toBe(401);
    const owner = await meOf(ownerToken ?? "");
    expect(owner.role).toBe("owner");
    expect(owner.ownerSignIn).toEqual({ email: true, providers: [] });
    // One phone, not two: the old session was ended, not left beside the new one.
    expect(owner.phonesSignedIn).toBe(1);
    expect(owner.codePhones).toBe(0);
  });

  it("needs the family PIN: none is a bad request, and a wrong one adds no sign-in", async () => {
    const family = await signUp(t);
    const email = newEmail();

    const missing = await post("/api/auth/owner/add", { email, password: PASSWORD }, family.token);
    expect(missing.statusCode).toBe(400);
    expect(errorCode(missing)).toBe("bad_request");

    const wrongPin = family.pin === "482916" ? "730518" : "482916";
    const wrong = await post(
      "/api/auth/owner/add",
      { email, password: PASSWORD, pin: wrongPin },
      family.token,
    );
    expect(wrong.statusCode).toBe(401);
    expect(errorCode(wrong)).toBe("sign_in_failed");
    expect(sessionToken(wrong)).toBeUndefined();

    // Nothing was written: no login, the phone is still the family's, the email still free.
    const { rows } = await t.raw.query("SELECT 1 FROM logins WHERE account_id = $1", [
      family.accountId,
    ]);
    expect(rows).toHaveLength(0);
    expect((await meOf(family.token)).role).toBe("family");
    expect((await ownerSignIn(email, PASSWORD)).statusCode).toBe(401);
    expect(await auditTypes(t.raw, family.accountId)).not.toContain("owner_added");
  });

  it("counts wrong PINs with sign-in and delete, and is refused while locked", async () => {
    const family = await signUp(t);
    const wrongPin = family.pin === "482916" ? "730518" : "482916";
    const body = (pin: string) => ({ email: newEmail(), password: PASSWORD, pin });

    // One wrong PIN at sign-in counts toward the same limit.
    expect((await signIn(t, family.familyCode, wrongPin)).statusCode).toBe(401);
    for (let i = 1; i < MAX_FAILED_ATTEMPTS; i += 1) {
      const res = await post("/api/auth/owner/add", body(wrongPin), family.token);
      expect(res.statusCode).toBe(401);
    }
    const locked = await post("/api/auth/owner/add", body(family.pin), family.token);
    expect(locked.statusCode).toBe(429);
    expect(errorCode(locked)).toBe("account_locked");
    expect(sessionToken(locked)).toBeUndefined();
    expect((await meOf(family.token)).role).toBe("family");
    expect(await auditTypes(t.raw, family.accountId)).toContain("lockout");

    // After the lock, the right PIN works, and that clears the count.
    t.clock.advance(LOCK_DURATION_MS + 1000);
    const ok = await post("/api/auth/owner/add", body(family.pin), family.token);
    expect(ok.statusCode, ok.body).toBe(200);
    expect((await meOf(sessionToken(ok) ?? "")).role).toBe("owner");
  });

  it("refuses an email that another family's owner uses", async () => {
    const owner = await ownerSignUp();
    const family = await signUp(t);
    const res = await post(
      "/api/auth/owner/add",
      { email: owner.email, password: PASSWORD, pin: family.pin },
      family.token,
    );
    expect(res.statusCode).toBe(409);
    expect(errorCode(res)).toBe("email_taken");
  });
});

describe("forgot password and reset", () => {
  function lastLink(to: string): string {
    const message = mailer.sent.filter((m) => m.to.toLowerCase() === to.toLowerCase()).at(-1);
    if (message === undefined) throw new Error("no message");
    const fromLink = /#token=([A-Za-z0-9_-]{43})/.exec(message.text)?.[1];
    if (fromLink === undefined) throw new Error("no link");
    return fromLink;
  }
  const flush = () => new Promise((resolve) => setImmediate(resolve));
  function sentTo(to: string): number {
    return mailer.sent.filter((m) => m.to.toLowerCase() === to.toLowerCase()).length;
  }
  /** Waits until `to` has more than `count` messages, or fails after a few seconds. */
  async function mailArrives(to: string, count: number): Promise<void> {
    const deadline = Date.now() + 5000;
    while (sentTo(to) <= count) {
      if (Date.now() > deadline) throw new Error("no reset email arrived");
      await new Promise((resolve) => setTimeout(resolve, 10));
    }
  }
  /**
   * Asks for a reset link and waits for its email. The route answers before the link is stored
   * and sent (threat model 7b), so the email comes a moment after the answer.
   */
  async function forgot(email: string): Promise<void> {
    const before = sentTo(email);
    const res = await post("/api/auth/password/forgot", { email });
    expect(res.statusCode, res.body).toBe(200);
    expect(res.json()).toEqual({ sent: true });
    await mailArrives(email, before);
  }

  it("says the same for an unknown email, and sends nothing", async () => {
    const before = mailer.sent.length;
    const res = await post("/api/auth/password/forgot", { email: newEmail() });
    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual({ sent: true });
    await flush();
    expect(mailer.sent.length).toBe(before);
  });

  it("answers without waiting for the reset link to be stored, the same as for an unknown email", async () => {
    const owner = await ownerSignUp();
    const unknown = await post("/api/auth/password/forgot", { email: newEmail() });
    // Hold every write to the reset table: if the route waited for its write, it could not answer.
    const blocker = await t.raw.connect();
    let held = true;
    try {
      await blocker.query("BEGIN");
      await blocker.query("LOCK TABLE password_resets IN ACCESS EXCLUSIVE MODE");
      const before = sentTo(owner.email);
      const known = await Promise.race([
        post("/api/auth/password/forgot", { email: owner.email }),
        new Promise<never>((_resolve, reject) =>
          setTimeout(() => {
            reject(new Error("the answer waited for the reset row"));
          }, 3000),
        ),
      ]);
      expect(known.statusCode).toBe(unknown.statusCode);
      expect(known.json()).toEqual(unknown.json());
      // The link is not stored yet, so no email has gone either.
      expect(sentTo(owner.email)).toBe(before);

      await blocker.query("COMMIT");
      held = false;
      await mailArrives(owner.email, before);
    } finally {
      if (held) await blocker.query("ROLLBACK");
      blocker.release();
    }
    // The link was stored after all, and works.
    const { rows } = await t.raw.query(
      "SELECT 1 FROM password_resets r JOIN logins l ON l.id = r.login_id WHERE l.account_id = $1",
      [owner.accountId],
    );
    expect(rows).toHaveLength(1);
    const res = await post("/api/auth/password/reset", {
      token: lastLink(owner.email),
      password: OTHER_PASSWORD,
    });
    expect(res.statusCode, res.body).toBe(200);
  });

  it("is not offered without a mail service", async () => {
    const bare = await authTestApp();
    try {
      const res = await bare.app.inject({
        method: "POST",
        url: "/api/auth/password/forgot",
        headers: SAME_SITE,
        payload: { email: newEmail() },
      });
      expect(res.statusCode).toBe(404);
      expect(apiErrorSchema.parse(res.json()).error.code).toBe("not_available");
    } finally {
      await bare.close();
    }
  });

  it("sends a link in the address's fragment that works once, ends sessions and clears a lockout", async () => {
    const owner = await ownerSignUp();
    for (let i = 0; i < MAX_FAILED_ATTEMPTS; i += 1) await ownerSignIn(owner.email, OTHER_PASSWORD);
    await forgot(owner.email);
    const message = mailer.sent.at(-1);
    expect(message?.subject).toBe("Reset your TeleTummy password");
    expect(message?.text).toContain("/reset-password#token=");
    expect(message?.text).not.toContain("?token=");
    const token = lastLink(owner.email);

    const res = await post("/api/auth/password/reset", { token, password: OTHER_PASSWORD });
    expect(res.statusCode, res.body).toBe(200);
    expect((await me(t, owner.token)).statusCode).toBe(401);
    expect((await ownerSignIn(owner.email, owner.password)).statusCode).toBe(401);
    expect((await ownerSignIn(owner.email, OTHER_PASSWORD)).statusCode).toBe(200);
    expect(await auditTypes(t.raw, owner.accountId)).toContain("password_reset");

    const again = await post("/api/auth/password/reset", { token, password: PASSWORD });
    expect(again.statusCode).toBe(400);
    expect(errorCode(again)).toBe("invalid_link");
  });

  it("a link stops working after 30 minutes, and a newer link replaces an older one", async () => {
    const owner = await ownerSignUp();
    await forgot(owner.email);
    const first = lastLink(owner.email);
    await forgot(owner.email);
    const second = lastLink(owner.email);
    expect(second).not.toBe(first);
    expect(
      (await post("/api/auth/password/reset", { token: first, password: OTHER_PASSWORD }))
        .statusCode,
    ).toBe(400);

    t.clock.advance(30 * 60 * 1000 + 1000);
    const late = await post("/api/auth/password/reset", {
      token: second,
      password: OTHER_PASSWORD,
    });
    expect(late.statusCode).toBe(400);
    expect(errorCode(late)).toBe("invalid_link");
  });

  it("two asks sent together leave one link: the newest stored one works, the other is refused", async () => {
    const owner = await ownerSignUp();
    const before = sentTo(owner.email);
    // Hold the reset table so both asks are in flight at once, as with a double tap: each one's
    // write starts before either has committed.
    const blocker = await t.raw.connect();
    let held = true;
    try {
      await blocker.query("BEGIN");
      await blocker.query("LOCK TABLE password_resets IN ACCESS EXCLUSIVE MODE");
      const answers = await Promise.all([
        post("/api/auth/password/forgot", { email: owner.email }),
        post("/api/auth/password/forgot", { email: owner.email }),
      ]);
      for (const res of answers) expect(res.statusCode, res.body).toBe(200);
      // Both writes are waiting on a lock (the table, or the other ask's lock on the login).
      const deadline = Date.now() + 5000;
      for (;;) {
        const { rows } = await t.raw.query<{ n: number }>(
          "SELECT count(*)::int AS n FROM pg_stat_activity WHERE datname = current_database() AND wait_event_type = 'Lock'",
        );
        if ((rows[0]?.n ?? 0) >= 2) break;
        if (Date.now() > deadline) throw new Error("the two asks did not both start");
        await new Promise((resolve) => setTimeout(resolve, 10));
      }
      await blocker.query("COMMIT");
      held = false;
    } finally {
      if (held) await blocker.query("ROLLBACK");
      blocker.release();
    }
    await mailArrives(owner.email, before + 1);
    const tokens = mailer.sent
      .filter((m) => m.to.toLowerCase() === owner.email.toLowerCase())
      .slice(before)
      .map((m) => /#token=([A-Za-z0-9_-]{43})/.exec(m.text)?.[1] ?? "");
    expect(tokens).toHaveLength(2);

    const { rows } = await t.raw.query<{ token_hash: string }>(
      "SELECT r.token_hash FROM password_resets r JOIN logins l ON l.id = r.login_id WHERE l.account_id = $1",
      [owner.accountId],
    );
    expect(rows).toHaveLength(1);
    const hash = (token: string) => createHash("sha256").update(token).digest("hex");
    const newest = tokens.find((token) => hash(token) === rows[0]?.token_hash);
    const older = tokens.find((token) => token !== newest);
    if (newest === undefined || older === undefined) throw new Error("no stored link matched");

    const refused = await post("/api/auth/password/reset", {
      token: older,
      password: OTHER_PASSWORD,
    });
    expect(refused.statusCode).toBe(400);
    expect(errorCode(refused)).toBe("invalid_link");
    const ok = await post("/api/auth/password/reset", { token: newest, password: OTHER_PASSWORD });
    expect(ok.statusCode, ok.body).toBe(200);
  });

  it("using a link removes the login's other links", async () => {
    const owner = await ownerSignUp();
    await forgot(owner.email);
    const token = lastLink(owner.email);
    // A second live row for the same login, as an older build could leave behind.
    const { rows: loginRows } = await t.raw.query<{ id: string }>(
      "SELECT id FROM logins WHERE account_id = $1",
      [owner.accountId],
    );
    const loginId = loginRows[0]?.id;
    const stray = "b".repeat(43);
    const strayHash = createHash("sha256").update(stray).digest("hex");
    const now = t.clock.now();
    await t.raw.query(
      "INSERT INTO password_resets (id, login_id, token_hash, expires_at, created_at) VALUES ($1, $2, $3, $4, $5)",
      [randomUUID(), loginId, strayHash, new Date(now.getTime() + 10 * 60 * 1000), now],
    );

    const res = await post("/api/auth/password/reset", { token, password: OTHER_PASSWORD });
    expect(res.statusCode, res.body).toBe(200);
    const { rows } = await t.raw.query(
      "SELECT 1 FROM password_resets WHERE login_id = $1 AND used_at IS NULL",
      [loginId],
    );
    expect(rows).toHaveLength(0);
    const strayUse = await post("/api/auth/password/reset", { token: stray, password: PASSWORD });
    expect(strayUse.statusCode).toBe(400);
    expect(errorCode(strayUse)).toBe("invalid_link");
  });

  it("checks the link before it hashes the new password: a made-up link costs no Argon2id work", async () => {
    // Audit L1: hashing first let anyone with no link make the server do a full Argon2id hash.
    const before = t.hasher.counts.hash;
    const madeUp = await post("/api/auth/password/reset", {
      token: "A".repeat(43),
      password: OTHER_PASSWORD,
    });
    expect(madeUp.statusCode).toBe(400);
    expect(errorCode(madeUp)).toBe("invalid_link");
    expect(t.hasher.counts.hash).toBe(before);

    // A used link and a link out of time are refused the same way, with no hash either.
    const owner = await ownerSignUp();
    await forgot(owner.email);
    const token = lastLink(owner.email);
    t.clock.advance(30 * 60 * 1000 + 1000);
    const late = t.hasher.counts.hash;
    const expired = await post("/api/auth/password/reset", { token, password: OTHER_PASSWORD });
    expect(errorCode(expired)).toBe("invalid_link");
    expect(t.hasher.counts.hash).toBe(late);

    await forgot(owner.email);
    const fresh = lastLink(owner.email);
    const good = t.hasher.counts.hash;
    expect(
      (await post("/api/auth/password/reset", { token: fresh, password: OTHER_PASSWORD }))
        .statusCode,
    ).toBe(200);
    expect(t.hasher.counts.hash).toBe(good + 1);
    const used = t.hasher.counts.hash;
    const again = await post("/api/auth/password/reset", { token: fresh, password: PASSWORD });
    expect(errorCode(again)).toBe("invalid_link");
    expect(t.hasher.counts.hash).toBe(used);
  });

  it("refuses a weak new password before it uses the link", async () => {
    const owner = await ownerSignUp();
    await forgot(owner.email);
    const token = lastLink(owner.email);
    const weak = await post("/api/auth/password/reset", {
      token,
      password: "aaaaaaaaaaaaaaaaaaaa",
    });
    expect(errorCode(weak)).toBe("weak_password");
    expect(
      (await post("/api/auth/password/reset", { token, password: OTHER_PASSWORD })).statusCode,
    ).toBe(200);
  });
});

describe("changing the password", () => {
  it("needs the current password, and signs the owner's other phones out", async () => {
    const owner = await ownerSignUp();
    const otherPhone = sessionToken(await ownerSignIn(owner.email, owner.password)) ?? "";
    const wrong = await post(
      "/api/me/password",
      { currentPassword: OTHER_PASSWORD, newPassword: OTHER_PASSWORD },
      owner.token,
    );
    expect(wrong.statusCode).toBe(401);
    const res = await post(
      "/api/me/password",
      { currentPassword: owner.password, newPassword: OTHER_PASSWORD },
      owner.token,
    );
    expect(res.statusCode, res.body).toBe(200);
    expect((await me(t, owner.token)).statusCode).toBe(200);
    expect((await me(t, otherPhone)).statusCode).toBe(401);
    expect((await ownerSignIn(owner.email, OTHER_PASSWORD)).statusCode).toBe(200);
    expect(await auditTypes(t.raw, owner.accountId)).toContain("password_changed");
  });
});

describe("deleting the family", () => {
  function deleteMe(token: string, payload: object) {
    return t.app.inject({
      method: "DELETE",
      url: "/api/me",
      headers: { ...SAME_SITE, ...cookieHeader(token) },
      payload,
    });
  }

  it("an owner deletes with the password, not the PIN", async () => {
    const owner = await ownerSignUp();
    const pin = await setPin(owner);
    expect((await deleteMe(owner.token, { pin })).statusCode).toBe(400);
    expect((await deleteMe(owner.token, { password: OTHER_PASSWORD })).statusCode).toBe(401);
    const res = await deleteMe(owner.token, { password: owner.password });
    expect(res.statusCode, res.body).toBe(200);
    const left = await t.raw.query("SELECT 1 FROM logins WHERE account_id = $1", [owner.accountId]);
    expect(left.rowCount).toBe(0);
    expect((await ownerSignIn(owner.email, owner.password)).statusCode).toBe(401);
  });

  it("a family without an owner still deletes with the PIN", async () => {
    const family = await signUp(t);
    expect((await deleteMe(family.token, { password: PASSWORD })).statusCode).toBe(400);
    expect((await deleteMe(family.token, { pin: family.pin })).statusCode).toBe(200);
  });
});

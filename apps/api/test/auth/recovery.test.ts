import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  isWellFormedRecoveryCode,
  meResponseSchema,
  newRecoveryCodeResponseSchema,
  normalizeRecoveryCode,
  recoverResponseSchema,
} from "@tummy/shared";
import { deriveKeys, recoveryLookup } from "../../src/auth/keys.js";
import { MAX_FAILED_ATTEMPTS } from "../../src/auth/pin-check.js";
import { SAME_SITE } from "../same-site.js";
import {
  accountRow,
  auditTypes,
  authTestApp,
  cookieHeader,
  me,
  okPin,
  sessionToken,
  signIn,
  signUp,
  TEST_SECRET,
  type AuthTestApp,
} from "./helpers.js";

/**
 * The one-time recovery code (ADR 0025): shown once at sign-up, kept only as a keyed hash, used
 * once to set a new PIN and get the family code back, then replaced.
 */

const keys = deriveKeys(TEST_SECRET);

let t: AuthTestApp;
beforeAll(async () => {
  t = await authTestApp();
});
afterAll(async () => {
  await t.close();
});

function recover(recoveryCode: string, pin: string) {
  return t.app.inject({
    method: "POST",
    url: "/api/auth/recover",
    headers: SAME_SITE,
    payload: { recoveryCode, pin },
  });
}

function newCode(token: string, pin: string) {
  return t.app.inject({
    method: "POST",
    url: "/api/auth/recovery-code",
    headers: { ...SAME_SITE, ...cookieHeader(token) },
    payload: { pin },
  });
}

async function recoveryLookupOf(id: string): Promise<string | null> {
  const { rows } = await t.raw.query<{ recovery_lookup: string | null }>(
    "SELECT recovery_lookup FROM accounts WHERE id = $1",
    [id],
  );
  return rows[0]?.recovery_lookup ?? null;
}

function otherPin(pin: string): string {
  const next = okPin();
  return next === pin ? okPin() : next;
}

describe("the recovery code at sign-up", () => {
  it("is shown once as six groups of four and stored only as its keyed hash", async () => {
    const family = await signUp(t);
    expect(family.recoveryCode.split("-").map((g) => g.length)).toEqual([4, 4, 4, 4, 4, 4]);
    const normalized = normalizeRecoveryCode(family.recoveryCode);
    expect(isWellFormedRecoveryCode(normalized)).toBe(true);
    const stored = await recoveryLookupOf(family.accountId);
    expect(stored).toBe(recoveryLookup(keys, normalized));
    expect(stored).toMatch(/^[0-9a-f]{64}$/);
    expect(stored).not.toContain(normalized);
    const body = meResponseSchema.parse((await me(t, family.token)).json());
    expect(body.recoveryCode).toBe(true);
  });

  it("is different for every family", async () => {
    const a = await signUp(t);
    const b = await signUp(t);
    expect(a.recoveryCode).not.toBe(b.recoveryCode);
  });
});

describe("POST /api/auth/recover", () => {
  it("sets a new PIN, gives the family code back, signs out every other phone and swaps the code", async () => {
    const family = await signUp(t);
    const helperPhone = sessionToken(await signIn(t, family.familyCode, family.pin)) ?? "";
    const newPin = otherPin(family.pin);

    const res = await recover(family.recoveryCode.toLowerCase().replaceAll("-", " "), newPin);
    expect(res.statusCode, res.body).toBe(200);
    const body = recoverResponseSchema.parse(res.json());
    expect(body.familyCode).toBe(family.familyCode);
    expect(body.recoveryCode).not.toBe(family.recoveryCode);
    expect(await recoveryLookupOf(family.accountId)).toBe(
      recoveryLookup(keys, normalizeRecoveryCode(body.recoveryCode)),
    );

    // This phone is signed in; the others are not.
    const token = sessionToken(res) ?? "";
    expect((await me(t, token)).statusCode).toBe(200);
    expect((await me(t, family.token)).statusCode).toBe(401);
    expect((await me(t, helperPhone)).statusCode).toBe(401);

    // The new PIN works and the old one does not.
    expect((await signIn(t, family.familyCode, newPin)).statusCode).toBe(200);
    expect((await signIn(t, family.familyCode, family.pin)).statusCode).toBe(401);
    expect(await auditTypes(t.raw, family.accountId)).toContain("recovery_used");
  });

  it("works once: the same code again is refused, and the new one works", async () => {
    const family = await signUp(t);
    const first = recoverResponseSchema.parse(
      (await recover(family.recoveryCode, otherPin(family.pin))).json(),
    );
    const again = await recover(family.recoveryCode, otherPin(family.pin));
    expect(again.statusCode).toBe(401);
    expect(again.json()).toMatchObject({ error: { code: "sign_in_failed" } });
    expect((await recover(first.recoveryCode, otherPin(family.pin))).statusCode).toBe(200);
  });

  it("lets only one of two phones that send the same code at once through", async () => {
    const family = await signUp(t);
    const results = await Promise.all([
      recover(family.recoveryCode, otherPin(family.pin)),
      recover(family.recoveryCode, otherPin(family.pin)),
    ]);
    expect(results.map((r) => r.statusCode).sort()).toEqual([200, 401]);
  });

  it("does the same Argon2id work for a code that matches nothing, and records the miss apart", async () => {
    const before = t.hasher.counts.hash;
    const res = await recover("2345-6789-ABCD-EFGH-JKMN-PQRS", okPin());
    expect(res.statusCode).toBe(401);
    expect(t.hasher.counts.hash).toBe(before + 1);
    const bad = await recover("nope", okPin());
    expect(bad.statusCode).toBe(401);
    expect(t.hasher.counts.hash).toBe(before + 2);
    const { rows } = await t.raw.query<{ n: string }>(
      "SELECT count(*) AS n FROM audit_events WHERE type = 'recovery_failed' AND account_id IS NULL",
    );
    expect(Number(rows[0]?.n)).toBeGreaterThanOrEqual(2);
  });

  it("answers an unknown, a badly typed and a used code all the same way", async () => {
    const family = await signUp(t);
    await recover(family.recoveryCode, otherPin(family.pin));
    const used = await recover(family.recoveryCode, okPin());
    const unknown = await recover("2345-6789-ABCD-EFGH-JKMN-PQRS", okPin());
    const badShape = await recover("not a code", okPin());
    for (const res of [used, unknown, badShape]) {
      expect(res.statusCode).toBe(401);
      expect(res.json()).toEqual(used.json());
    }
  });

  it("refuses an easy PIN before looking at the code", async () => {
    const family = await signUp(t);
    const res = await recover(family.recoveryCode, "123456");
    expect(res.statusCode).toBe(400);
    expect(res.json()).toMatchObject({ error: { code: "weak_pin" } });
    // The code was not spent.
    expect(await recoveryLookupOf(family.accountId)).toBe(
      recoveryLookup(keys, normalizeRecoveryCode(family.recoveryCode)),
    );
  });

  it("clears a lockout, since the new PIN replaces the old one", async () => {
    const family = await signUp(t);
    const wrong = family.pin === "730518" ? "482916" : "730518";
    for (let i = 0; i < MAX_FAILED_ATTEMPTS; i += 1) {
      await signIn(t, family.familyCode, wrong);
    }
    expect((await accountRow(t.raw, family.accountId))?.locked_until).not.toBeNull();
    const newPin = otherPin(family.pin);
    expect((await recover(family.recoveryCode, newPin)).statusCode).toBe(200);
    expect(await accountRow(t.raw, family.accountId)).toEqual({
      failed_attempts: 0,
      locked_until: null,
    });
    expect((await signIn(t, family.familyCode, newPin)).statusCode).toBe(200);
  });

  it("gives a family made before the code was kept encrypted a new family code", async () => {
    const family = await signUp(t);
    await t.raw.query("UPDATE accounts SET code_encrypted = NULL WHERE id = $1", [
      family.accountId,
    ]);
    const newPin = otherPin(family.pin);
    const body = recoverResponseSchema.parse((await recover(family.recoveryCode, newPin)).json());
    expect(body.familyCode).not.toBe(family.familyCode);
    expect((await signIn(t, body.familyCode, newPin)).statusCode).toBe(200);
    expect((await signIn(t, family.familyCode, newPin)).statusCode).toBe(401);
    expect(await auditTypes(t.raw, family.accountId)).toContain("code_rotated");
  });

  it("does nothing for a family with an owner: adding the owner ends the code", async () => {
    const family = await signUp(t);
    const added = await t.app.inject({
      method: "POST",
      url: "/api/auth/owner/add",
      headers: { ...SAME_SITE, ...cookieHeader(family.token) },
      payload: {
        email: `recovery-${String(Date.now())}@example.test`,
        password: "quiet harbor lantern ninety",
        pin: family.pin,
      },
    });
    expect(added.statusCode, added.body).toBe(200);
    expect(await recoveryLookupOf(family.accountId)).toBeNull();
    expect((await recover(family.recoveryCode, otherPin(family.pin))).statusCode).toBe(401);
    // The owner's phone is told there is no recovery code.
    const owner = meResponseSchema.parse((await me(t, sessionToken(added) ?? "")).json());
    expect(owner.recoveryCode).toBe(false);
    // And even a lookup left behind by mistake would not open a family with an owner.
    const stray = normalizeRecoveryCode("2345-6789-ABCD-EFGH-JKMN-PQRS");
    await t.raw.query("UPDATE accounts SET recovery_lookup = $2 WHERE id = $1", [
      family.accountId,
      recoveryLookup(keys, stray),
    ]);
    expect((await recover(stray, otherPin(family.pin))).statusCode).toBe(401);
  });
});

describe("POST /api/auth/recovery-code", () => {
  it("makes a new code with the PIN; the old code stops working", async () => {
    const family = await signUp(t);
    const res = await newCode(family.token, family.pin);
    expect(res.statusCode, res.body).toBe(200);
    const { recoveryCode } = newRecoveryCodeResponseSchema.parse(res.json());
    expect(recoveryCode).not.toBe(family.recoveryCode);
    expect((await recover(family.recoveryCode, otherPin(family.pin))).statusCode).toBe(401);
    expect((await recover(recoveryCode, otherPin(family.pin))).statusCode).toBe(200);
    expect(await auditTypes(t.raw, family.accountId)).toContain("recovery_code_made");
  });

  it("refuses a wrong PIN and counts it toward the lockout", async () => {
    const family = await signUp(t);
    const wrong = family.pin === "730518" ? "482916" : "730518";
    const res = await newCode(family.token, wrong);
    expect(res.statusCode).toBe(401);
    expect((await accountRow(t.raw, family.accountId))?.failed_attempts).toBe(1);
    expect(await recoveryLookupOf(family.accountId)).toBe(
      recoveryLookup(keys, normalizeRecoveryCode(family.recoveryCode)),
    );
  });

  it("is refused to an owner and to a helper", async () => {
    const family = await signUp(t);
    const added = await t.app.inject({
      method: "POST",
      url: "/api/auth/owner/add",
      headers: { ...SAME_SITE, ...cookieHeader(family.token) },
      payload: {
        email: `recovery-roles-${String(Date.now())}@example.test`,
        password: "quiet harbor lantern ninety",
        pin: family.pin,
      },
    });
    const ownerToken = sessionToken(added) ?? "";
    const helperToken = sessionToken(await signIn(t, family.familyCode, family.pin)) ?? "";
    expect((await newCode(ownerToken, family.pin)).statusCode).toBe(403);
    expect((await newCode(helperToken, family.pin)).statusCode).toBe(403);
    expect(await recoveryLookupOf(family.accountId)).toBeNull();
  });

  it("answers 429 once the PIN is locked, even with the right PIN", async () => {
    const family = await signUp(t);
    const wrong = family.pin === "730518" ? "482916" : "730518";
    for (let i = 0; i < MAX_FAILED_ATTEMPTS; i += 1) {
      await newCode(family.token, wrong);
    }
    const res = await newCode(family.token, family.pin);
    expect(res.statusCode).toBe(429);
    expect(res.json()).toMatchObject({ error: { code: "account_locked" } });
  });

  it("is not for a phone that is not signed in", async () => {
    const res = await t.app.inject({
      method: "POST",
      url: "/api/auth/recovery-code",
      headers: SAME_SITE,
      payload: { pin: okPin() },
    });
    expect(res.statusCode).toBe(401);
  });
});

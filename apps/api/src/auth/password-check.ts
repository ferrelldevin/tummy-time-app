import { forAccount, type AccountId } from "../db/account-scope.js";
import type { Db } from "../db/client.js";
import type { Clock } from "./clock.js";
import { credentialStore, MAX_FAILED_ATTEMPTS, type LoginTarget } from "./credential-store.js";
import { LOCK_DURATION_MS } from "./pin-check.js";
import type { PinHasher } from "./pin-hash.js";

/**
 * Checks an owner's password with the same lockout rules as a PIN (ADR 0014, ADR 0003):
 * 5 wrong passwords in a row lock the login for 15 minutes, even the right password is refused
 * while locked, and a right password clears the count. Sign-in (by email), password change and
 * deleting the family (by login ID) share one count.
 *
 * An unknown email costs the same as a wrong password: one full Argon2id check against the
 * start-up dummy hash, one failed-sign-in audit event with no account, and the same answer.
 * Passwords are hashed with the same Argon2id settings as PINs (src/auth/pin-hash.ts).
 */

export type PasswordCheckResult =
  | { outcome: "ok"; accountId: AccountId; loginId: string }
  | { outcome: "failed" }
  | { outcome: "locked" };

export function passwordChecker(db: Db, hasher: PinHasher, clock: Clock) {
  const store = credentialStore(db);
  return async function checkPassword(
    target: LoginTarget,
    password: string,
  ): Promise<PasswordCheckResult> {
    const now = clock.now();
    const reservation = await store.reserveLoginAttempt(
      target,
      now,
      new Date(now.getTime() + LOCK_DURATION_MS),
    );

    if (reservation.kind === "unknown") {
      await hasher.verifyDummy(password);
      await store.recordUnknownCodeAttempt();
      return { outcome: "failed" };
    }

    const scope = forAccount(db, reservation.accountId);
    if (reservation.kind === "locked") {
      await scope.audit.record("sign_in_failed");
      return { outcome: "locked" };
    }

    if (await hasher.verify(reservation.passwordHash, password)) {
      await store.clearLoginAttempts(reservation.loginId);
      return { outcome: "ok", accountId: reservation.accountId, loginId: reservation.loginId };
    }

    await scope.audit.record("sign_in_failed");
    if (reservation.attempt >= MAX_FAILED_ATTEMPTS) {
      await scope.audit.record("lockout");
    }
    return { outcome: "failed" };
  };
}

export type CheckPassword = ReturnType<typeof passwordChecker>;

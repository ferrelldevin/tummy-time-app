import { and, eq, gt, isNotNull, isNull, lt, lte, ne, or, sql } from "drizzle-orm";
import { toAccountId, type AccountId } from "../db/account-scope.js";
import type { Queryable } from "../db/client.js";
import {
  accounts,
  auditEvents,
  loginIdentities,
  logins,
  passwordResets,
  sessions,
} from "../db/schema.js";

/**
 * THE QUERIES THAT RUN BEFORE ANYONE IS SIGNED IN (ADR 0008, "Reopen if"; threat model #8).
 *
 * Everything else that touches an account's rows goes through forAccount() in
 * src/db/account-scope.ts, which needs an account ID that a signed-in session proved. These
 * queries cannot: they are how that ID is found in the first place. So they live here, in one
 * file, and test/account-scope-guard.test.ts allows this file (and only this file) to use the
 * accounts, sessions and audit_events tables for exactly these jobs:
 *
 * - find an account by the keyed hash of its family code, and count a PIN attempt on it;
 * - create an account;
 * - lock an account, or clear its count after a right PIN;
 * - find, refresh or end a session by the hash of its token;
 * - write a failed-sign-in audit event that has no account (the code matched none).
 *
 * From ADR 0014 (the owner sign-in), the same jobs for the logins, login_identities and
 * password_resets tables:
 *
 * - make a new family together with its owner's login;
 * - find a login by the keyed hash of its email, and count a password attempt on it;
 * - find a login by the keyed hash of a provider's number for the person;
 * - store a reset link's hash, use it once, and set the new password.
 *
 * Nothing here returns a PIN hash to a route, and nothing here is reachable from a route
 * directly: src/auth/ calls it.
 */

/** Five wrong PINs in a row lock the account (ADR 0003). */
export const MAX_FAILED_ATTEMPTS = 5;

/** Which account a PIN attempt is for: by family code (sign-in) or by ID (delete account). */
export type AttemptTarget = { codeLookup: string } | { accountId: AccountId };

export type Reservation =
  | { kind: "reserved"; accountId: AccountId; pinHash: string; attempt: number }
  | { kind: "locked"; accountId: AccountId }
  | { kind: "unknown" };

export interface StoredSession {
  accountId: AccountId;
  /** The owner login that started it, or null for a family-code session (ADR 0014). */
  loginId: string | null;
  createdAt: Date;
  lastSeenAt: Date;
  expiresAt: Date;
}

/**
 * A family with no PIN (made by an owner who has not turned sharing on) cannot be signed in to
 * with a PIN at all: it is treated exactly like a code that matches nothing (ADR 0014).
 */
function whereTarget(target: AttemptTarget) {
  return and(
    "codeLookup" in target
      ? eq(accounts.codeLookup, target.codeLookup)
      : eq(accounts.id, target.accountId),
    isNotNull(accounts.pinHash),
  );
}

/** Which login a password attempt is for: by email (sign-in) or by ID (change, delete). */
export type LoginTarget = { emailLookup: string } | { loginId: string };

export type LoginReservation =
  | {
      kind: "reserved";
      loginId: string;
      accountId: AccountId;
      passwordHash: string;
      attempt: number;
    }
  | { kind: "locked"; loginId: string; accountId: AccountId }
  | { kind: "unknown" };

/** Only logins with a password can take a password attempt. */
function whereLogin(target: LoginTarget) {
  return and(
    "emailLookup" in target
      ? eq(logins.emailLookup, target.emailLookup)
      : eq(logins.id, target.loginId),
    isNotNull(logins.passwordHash),
  );
}

/** What a new owner family needs: everything is made by the caller before the insert. */
export interface NewOwnerFamily {
  accountId: string;
  codeLookup: string;
  codeEncrypted: string;
  /** Email and password, or neither (a provider sign-up). */
  emailLookup: string | null;
  passwordHash: string | null;
  /** A provider sign-up: the identity to link to the new login. */
  identity?: { provider: "google" | "microsoft"; subjectLookup: string };
}

export type NewOwnerFamilyResult =
  | { outcome: "created"; accountId: AccountId; loginId: string }
  /** The email (or the provider identity) already has a login. */
  | { outcome: "taken" }
  /** The family code collided with another family's: the caller makes a new one and retries. */
  | { outcome: "code_collision" };

/**
 * Locks one login's row until the transaction ends (SELECT ... FOR UPDATE), so that the
 * transactions that change its reset links run one after another.
 */
async function lockLogin(tx: Queryable, loginId: string): Promise<void> {
  await tx.select({ id: logins.id }).from(logins).where(eq(logins.id, loginId)).for("update");
}

/** Postgres's "unique violation", and which constraint it was. */
function uniqueViolation(error: unknown): string | null {
  const found = [error, (error as { cause?: unknown } | null)?.cause].find(
    (e): e is { code: string; constraint?: string } =>
      typeof e === "object" && e !== null && (e as { code?: unknown }).code === "23505",
  );
  return found ? (found.constraint ?? "") : null;
}

export function credentialStore(db: Queryable) {
  return {
    /**
     * Adds an account. Returns null when the code_lookup is already taken (a code collision).
     * From ADR 0014 the caller picks the ID and passes the code encrypted with it, so an owner
     * added later can see the code again.
     */
    async createAccount(
      codeLookup: string,
      pinHash: string,
      extra?: { id: string; codeEncrypted: string; recoveryLookup?: string },
    ): Promise<AccountId | null> {
      const rows = await db
        .insert(accounts)
        .values({ codeLookup, pinHash, ...extra })
        .onConflictDoNothing({ target: accounts.codeLookup })
        .returning({ id: accounts.id });
      const id = rows[0]?.id;
      return id === undefined ? null : toAccountId(id);
    },

    /**
     * Uses a family's one-time recovery code (ADR 0025), in one UPDATE: the row whose
     * recovery_lookup matches gets the new PIN hash and the NEXT code's lookup in its place, and
     * its wrong-PIN count and lock are cleared. Because the match and the swap are one statement,
     * two phones sending the same code at once cannot both win: the second finds no row. A family
     * with an owner never matches (the owner resets with the email instead), even if a lookup was
     * somehow left behind. Returns null when nothing matched.
     */
    async useRecoveryCode(
      lookup: string,
      nextLookup: string,
      pinHash: string,
    ): Promise<{ accountId: AccountId; codeEncrypted: string | null } | null> {
      const rows = await db
        .update(accounts)
        .set({ recoveryLookup: nextLookup, pinHash, failedAttempts: 0, lockedUntil: null })
        .where(
          and(
            eq(accounts.recoveryLookup, lookup),
            sql`NOT EXISTS (SELECT 1 FROM ${logins} WHERE ${logins.accountId} = ${accounts.id})`,
          ),
        )
        .returning({ id: accounts.id, codeEncrypted: accounts.codeEncrypted });
      const row = rows[0];
      return row ? { accountId: toAccountId(row.id), codeEncrypted: row.codeEncrypted } : null;
    },

    /** The account a family code belongs to, without counting an attempt (dev-fake only). */
    async findAccountId(codeLookup: string): Promise<AccountId | null> {
      const rows = await db
        .select({ id: accounts.id })
        .from(accounts)
        .where(eq(accounts.codeLookup, codeLookup))
        .limit(1);
      const id = rows[0]?.id;
      return id === undefined ? null : toAccountId(id);
    },

    /**
     * Counts a PIN attempt BEFORE the PIN is checked, in one UPDATE, so that parallel guesses
     * cannot get past the limit: each one must win a row from the database first, and the
     * database hands out at most MAX_FAILED_ATTEMPTS of them. The attempt is counted as wrong
     * until clearAttempts() says otherwise.
     *
     * The attempt that reaches the limit sets the lock in the same UPDATE. Counting and locking
     * are one step, so nothing that goes wrong afterwards (a crash, a lost connection) can leave
     * an account at the limit with no lock and so no time at which it opens again.
     *
     * A lock whose time has passed is lifted here, and the count starts again at 1.
     */
    async reserveAttempt(target: AttemptTarget, now: Date, lockUntil: Date): Promise<Reservation> {
      const lockOver = and(
        sql`${accounts.lockedUntil} IS NOT NULL`,
        lte(accounts.lockedUntil, now),
      );
      const rows = await db
        .update(accounts)
        .set({
          failedAttempts: sql`CASE WHEN ${lockOver} THEN 1 ELSE ${accounts.failedAttempts} + 1 END`,
          lockedUntil: sql`CASE WHEN NOT (${lockOver}) AND ${accounts.failedAttempts} + 1 >= ${MAX_FAILED_ATTEMPTS} THEN ${lockUntil.toISOString()}::timestamptz ELSE NULL END`,
        })
        .where(
          and(
            whereTarget(target),
            or(
              and(isNull(accounts.lockedUntil), lt(accounts.failedAttempts, MAX_FAILED_ATTEMPTS)),
              lockOver,
            ),
          ),
        )
        .returning({
          id: accounts.id,
          pinHash: accounts.pinHash,
          attempt: accounts.failedAttempts,
        });
      const row = rows[0];
      if (row?.pinHash) {
        return {
          kind: "reserved",
          accountId: toAccountId(row.id),
          pinHash: row.pinHash,
          attempt: row.attempt,
        };
      }
      // No row: either no such account, or it is locked.
      const existing = await db
        .select({ id: accounts.id })
        .from(accounts)
        .where(whereTarget(target))
        .limit(1);
      const id = existing[0]?.id;
      return id === undefined
        ? { kind: "unknown" }
        : { kind: "locked", accountId: toAccountId(id) };
    },

    /** After a right PIN: the count of wrong PINs in a row starts again. */
    async clearAttempts(accountId: AccountId): Promise<void> {
      await db
        .update(accounts)
        .set({ failedAttempts: 0, lockedUntil: null })
        .where(eq(accounts.id, accountId));
    },

    async findSession(idHash: string): Promise<StoredSession | undefined> {
      const rows = await db
        .select({
          accountId: sessions.accountId,
          loginId: sessions.loginId,
          createdAt: sessions.createdAt,
          lastSeenAt: sessions.lastSeenAt,
          expiresAt: sessions.expiresAt,
        })
        .from(sessions)
        .where(eq(sessions.idHash, idHash))
        .limit(1);
      const row = rows[0];
      return row ? { ...row, accountId: toAccountId(row.accountId) } : undefined;
    },

    /** Ends one session, whichever account it belongs to. Knowing its token proves the right. */
    async deleteSession(idHash: string): Promise<void> {
      await db.delete(sessions).where(eq(sessions.idHash, idHash));
    },

    /** Records that the session was used. Only moves forward. */
    async touchSession(idHash: string, now: Date): Promise<void> {
      await db
        .update(sessions)
        .set({ lastSeenAt: now })
        .where(and(eq(sessions.idHash, idHash), lt(sessions.lastSeenAt, now)));
    },

    /** A failed sign-in for a family code that matches no account: there is no account to name. */
    /** A recovery code that opened nothing (ADR 0025): kept apart from family code guesses. */
    async recordFailedRecovery(): Promise<void> {
      await db.insert(auditEvents).values({ type: "recovery_failed", accountId: null });
    },

    async recordUnknownCodeAttempt(): Promise<void> {
      await db.insert(auditEvents).values({ type: "sign_in_failed", accountId: null });
    },

    // -----------------------------------------------------------------------------------------
    // The owner sign-in (ADR 0014)

    /**
     * Makes a family and its owner's login in one transaction, so there is never a login with no
     * family or a family that lost its owner half way. The audit event for the new family is
     * written by the caller, through forAccount().
     */
    async createOwnerFamily(family: NewOwnerFamily): Promise<NewOwnerFamilyResult> {
      try {
        return await db.transaction(async (tx) => {
          await tx.insert(accounts).values({
            id: family.accountId,
            codeLookup: family.codeLookup,
            codeEncrypted: family.codeEncrypted,
            pinHash: null,
          });
          const [login] = await tx
            .insert(logins)
            .values({
              accountId: family.accountId,
              emailLookup: family.emailLookup,
              passwordHash: family.passwordHash,
            })
            .returning({ id: logins.id });
          if (!login) throw new Error("insert returned no row");
          if (family.identity) {
            await tx.insert(loginIdentities).values({ loginId: login.id, ...family.identity });
          }
          return {
            outcome: "created" as const,
            accountId: toAccountId(family.accountId),
            loginId: login.id,
          };
        });
      } catch (error) {
        const constraint = uniqueViolation(error);
        if (constraint === "accounts_code_lookup_key") return { outcome: "code_collision" };
        if (constraint !== null) return { outcome: "taken" };
        throw error;
      }
    },

    /** Whether an email already has a login (sign-up answers "email_taken"; see ADR 0014). */
    async emailTaken(emailLookup: string): Promise<boolean> {
      const rows = await db
        .select({ id: logins.id })
        .from(logins)
        .where(eq(logins.emailLookup, emailLookup))
        .limit(1);
      return rows.length > 0;
    },

    /** The login with a password for this email, without counting an attempt (forgot password). */
    async findPasswordLogin(emailLookup: string): Promise<{ loginId: string } | null> {
      const rows = await db
        .select({ id: logins.id })
        .from(logins)
        .where(whereLogin({ emailLookup }))
        .limit(1);
      const id = rows[0]?.id;
      return id === undefined ? null : { loginId: id };
    },

    /**
     * Counts a password attempt before the password is checked, exactly as reserveAttempt()
     * does for a PIN: one UPDATE hands out at most MAX_FAILED_ATTEMPTS tries, and the try that
     * reaches the limit sets the lock in the same statement.
     */
    async reserveLoginAttempt(
      target: LoginTarget,
      now: Date,
      lockUntil: Date,
    ): Promise<LoginReservation> {
      const lockOver = and(sql`${logins.lockedUntil} IS NOT NULL`, lte(logins.lockedUntil, now));
      const rows = await db
        .update(logins)
        .set({
          failedAttempts: sql`CASE WHEN ${lockOver} THEN 1 ELSE ${logins.failedAttempts} + 1 END`,
          lockedUntil: sql`CASE WHEN NOT (${lockOver}) AND ${logins.failedAttempts} + 1 >= ${MAX_FAILED_ATTEMPTS} THEN ${lockUntil.toISOString()}::timestamptz ELSE NULL END`,
        })
        .where(
          and(
            whereLogin(target),
            or(
              and(isNull(logins.lockedUntil), lt(logins.failedAttempts, MAX_FAILED_ATTEMPTS)),
              lockOver,
            ),
          ),
        )
        .returning({
          id: logins.id,
          accountId: logins.accountId,
          passwordHash: logins.passwordHash,
          attempt: logins.failedAttempts,
        });
      const row = rows[0];
      if (row?.passwordHash) {
        return {
          kind: "reserved",
          loginId: row.id,
          accountId: toAccountId(row.accountId),
          passwordHash: row.passwordHash,
          attempt: row.attempt,
        };
      }
      const existing = await db
        .select({ id: logins.id, accountId: logins.accountId })
        .from(logins)
        .where(whereLogin(target))
        .limit(1);
      const found = existing[0];
      return found === undefined
        ? { kind: "unknown" }
        : { kind: "locked", loginId: found.id, accountId: toAccountId(found.accountId) };
    },

    /** After a right password: the count of wrong ones starts again. */
    async clearLoginAttempts(loginId: string): Promise<void> {
      await db
        .update(logins)
        .set({ failedAttempts: 0, lockedUntil: null })
        .where(eq(logins.id, loginId));
    },

    /** The login a provider's person is linked to, if any. */
    async findIdentity(
      subjectLookup: string,
    ): Promise<{ loginId: string; accountId: AccountId } | null> {
      const rows = await db
        .select({ loginId: logins.id, accountId: logins.accountId })
        .from(loginIdentities)
        .innerJoin(logins, eq(loginIdentities.loginId, logins.id))
        .where(eq(loginIdentities.subjectLookup, subjectLookup))
        .limit(1);
      const row = rows[0];
      return row ? { loginId: row.loginId, accountId: toAccountId(row.accountId) } : null;
    },

    /**
     * Stores a reset link's hash. Any older link for the same login stops working, so only the
     * newest email counts.
     *
     * The login's row is locked first (SELECT ... FOR UPDATE), so two asks for the same login
     * (a double tap is enough, since the route answers before this runs) take turns: the second
     * waits until the first has committed, then deletes the first one's row and stores its own.
     * Without the lock both would delete nothing, both would insert, and two links would work.
     * useReset() takes the same lock first, so the two never wait on each other in a circle.
     */
    async createReset(loginId: string, tokenHash: string, now: Date, expiresAt: Date) {
      await db.transaction(async (tx) => {
        await lockLogin(tx, loginId);
        await tx.delete(passwordResets).where(eq(passwordResets.loginId, loginId));
        await tx.insert(passwordResets).values({ loginId, tokenHash, createdAt: now, expiresAt });
      });
    },

    /**
     * A cheap look, before any Argon2id work: is this link known, unused and in time? It changes
     * nothing and takes no lock. useReset() checks all of it again under the lock, so a link used
     * or replaced between the two is still refused there. The link is found by its SHA-256 hash,
     * the same way useReset() finds it, so the token itself is never compared.
     */
    async isResetUsable(tokenHash: string, now: Date): Promise<boolean> {
      const rows = await db
        .select({ id: passwordResets.id })
        .from(passwordResets)
        .where(
          and(
            eq(passwordResets.tokenHash, tokenHash),
            isNull(passwordResets.usedAt),
            gt(passwordResets.expiresAt, now),
          ),
        )
        .limit(1);
      return rows.length > 0;
    },

    /**
     * Uses a reset link once: sets the new password, clears the lockout, ends every session
     * that login started, and removes the login's other reset links, all in one transaction.
     * Returns null when the link is unknown, used or out of time; nothing changes then.
     *
     * Like createReset(), it locks the login's row before it touches password_resets, so the
     * two always take their locks in the same order.
     */
    async useReset(
      tokenHash: string,
      passwordHash: string,
      now: Date,
    ): Promise<{ loginId: string; accountId: AccountId } | null> {
      return db.transaction(async (tx) => {
        const [link] = await tx
          .select({ loginId: passwordResets.loginId })
          .from(passwordResets)
          .where(eq(passwordResets.tokenHash, tokenHash))
          .limit(1);
        if (link === undefined) return null;
        await lockLogin(tx, link.loginId);
        // Checked again under the lock: a newer ask may have removed this link meanwhile.
        const used = await tx
          .update(passwordResets)
          .set({ usedAt: now })
          .where(
            and(
              eq(passwordResets.tokenHash, tokenHash),
              eq(passwordResets.loginId, link.loginId),
              isNull(passwordResets.usedAt),
              gt(passwordResets.expiresAt, now),
            ),
          )
          .returning({ loginId: passwordResets.loginId });
        const loginId = used[0]?.loginId;
        if (loginId === undefined) return null;
        // No other link for this login may outlive the one just used. The used row stays,
        // marked, until the daily clean-up removes it (src/db/maintenance.ts).
        await tx
          .delete(passwordResets)
          .where(and(eq(passwordResets.loginId, loginId), ne(passwordResets.tokenHash, tokenHash)));
        const [login] = await tx
          .update(logins)
          .set({ passwordHash, failedAttempts: 0, lockedUntil: null })
          .where(and(eq(logins.id, loginId), isNotNull(logins.passwordHash)))
          .returning({ accountId: logins.accountId });
        if (!login) return null;
        await tx.delete(sessions).where(eq(sessions.loginId, loginId));
        return { loginId, accountId: toAccountId(login.accountId) };
      });
    },
  };
}

export type CredentialStore = ReturnType<typeof credentialStore>;

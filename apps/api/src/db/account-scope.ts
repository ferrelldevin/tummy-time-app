import {
  and,
  asc,
  count,
  eq,
  gt,
  inArray,
  isNotNull,
  isNull,
  ne,
  sql,
  type SQL,
} from "drizzle-orm";
import { z } from "zod";
import {
  BABIES_MAX,
  BABIES_SHOWING_MAX,
  CAREGIVERS_MAX,
  type BabyColor,
  type BabyIcon,
  type CaregiverRelationship,
} from "@tummy/shared";
import type { Queryable } from "./client.js";
import {
  babies,
  accounts,
  auditEvents,
  caregivers,
  loginIdentities,
  logins,
  sessions,
  studyEvents,
  studyParticipants,
  tummyLogs,
  type AuditEventType,
} from "./schema.js";

/**
 * THE ONE DOOR to rows that belong to an account (threat model #8).
 *
 * Every query on tummy_logs, sessions and audit_events goes through forAccount(). Each method
 * adds "account_id = <the signed-in account>" to its WHERE clause, and every insert sets
 * account_id itself, so a caller cannot forget the filter or point a row at another account.
 *
 * test/account-scope-guard.test.ts fails the build if any other file under src/ imports these
 * tables or names them in SQL text. test/db/account-scope.test.ts proves the filter holds with
 * two accounts.
 *
 * Lookups that happen before anyone is signed in (find a session by its hash, find an account
 * by its code) live in src/auth/credential-store.ts, the one other file the guard allows.
 *
 * The accounts table is used here only by this account's own ID: locking the account's row
 * before a write to its tummy logs (see lockedLogWrite below), deleting the account for good,
 * and, from ADR 0014, the family's PIN and code (the `family` methods below).
 *
 * The logins and login_identities tables (ADR 0014) are reached here only through the account
 * that owns them: every query joins or filters on logins.account_id = this account.
 */

declare const accountIdBrand: unique symbol;
/** An account ID that has been checked. Block 4 makes these from the signed-in session. */
export type AccountId = string & { readonly [accountIdBrand]: true };

const uuidSchema = z.uuid();

/** Checks that a value is a UUID and marks it as an account ID. */
export function toAccountId(value: string): AccountId {
  return uuidSchema.parse(value) as AccountId;
}

export type TummyLog = typeof tummyLogs.$inferSelect;
export interface NewTummyLog {
  id: string;
  startedAt: Date;
  durationSeconds: number;
  /**
   * Who logged it (ADR 0015), from the session, never from the phone. Stored on the first save
   * only: replacing or bringing back an entry keeps the caregiver it already has.
   */
  caregiverId?: string | null;
  /**
   * Which baby it was for (ADR 0026), from the phone. Undefined: leave it as it is (a new entry
   * gets none). Null: no baby. An ID that is not one of this family's babies is stored as null,
   * so the time is never lost and the answer says nothing about another family.
   */
  babyId?: string | null | undefined;
}
export interface TummyLogChanges {
  startedAt?: Date;
  durationSeconds?: number;
  deletedAt?: Date | null;
}
export type Session = typeof sessions.$inferSelect;
export type StudyParticipant = typeof studyParticipants.$inferSelect;
export type StudyEventRow = typeof studyEvents.$inferSelect;
/** A new participant: everything but the ID (made by the database) and the account (this one). */
export type NewStudyParticipant = Omit<typeof studyParticipants.$inferInsert, "id" | "accountId">;
/** A new event row, before the server adds its own time. */
export type NewStudyEvent = Omit<typeof studyEvents.$inferInsert, "serverTime">;
export type AuditEvent = typeof auditEvents.$inferSelect;
export type CaregiverRow = typeof caregivers.$inferSelect;
export type BabyRow = typeof babies.$inferSelect;

/**
 * What a baby write did (ADR 0026).
 * - not_found: no baby with this ID in this family. Another family's baby gives the same answer.
 * - too_many: the family already shows BABIES_SHOWING_MAX babies, or has BABIES_MAX rows.
 * - icon_taken: another showing baby in this family already has that icon.
 */
export type BabyWriteResult =
  | { outcome: "written"; baby: BabyRow }
  | { outcome: "not_found" | "too_many" | "icon_taken" | "no_account" };

/** Which session is asking, as the caregiver methods need it (ADR 0015). */
export interface CaregiverSession {
  idHash: string;
  /** The owner login that started it, or null for a family-code session. */
  loginId: string | null;
}

export type AddCaregiverResult =
  | { outcome: "added"; caregiver: CaregiverRow }
  | { outcome: "too_many" }
  | { outcome: "already_chosen" };

/** The next number from the one rev counter (ADR 0005). Only ever taken under the account lock. */
const nextRev = sql<number>`nextval('tummy_logs_rev_seq')`;

/**
 * What a sync write did.
 * - written: the entry was stored with a new rev.
 * - unchanged: nothing needed to change (deleting an entry that is already deleted).
 * - not_found: no entry with this ID belongs to this account. An entry with this ID that belongs
 *   to another account gives this same answer, and is left exactly as it was.
 * - no_account: the account itself is gone (deleted while the request was on its way).
 */
export type LogWriteResult =
  | { outcome: "written" | "unchanged"; entry: TummyLog }
  | { outcome: "not_found" }
  /** An edit (ADR 0016) found no live entry with that ID for this account. Nothing changed. */
  | { outcome: "not_live" }
  | { outcome: "no_account" };

export interface LogChanges {
  /** At most `limit` entries changed after the asked-for rev, oldest change first. */
  entries: TummyLog[];
  /** The highest rev among `entries`, or the asked-for rev when there are none. */
  latestRev: number;
  /** True when more changed entries are waiting after these. */
  more: boolean;
}

const NO_ACCOUNT = Symbol("no account");

export interface NewSession {
  idHash: string;
  createdAt: Date;
  expiresAt: Date;
  /** The owner login that started it; absent for a family-code session (ADR 0014). */
  loginId?: string | null;
}

/** This family's owner, as the account sees it: never an email or a hash (ADR 0014). */
export interface OwnerLogin {
  loginId: string;
  hasPassword: boolean;
  providers: ("google" | "microsoft")[];
}

export type AddOwnerResult = "added" | "email_taken" | "already_owned";
export type LinkIdentityResult = "linked" | "already_linked" | "used_elsewhere";

/** Postgres's "unique violation" (also when Drizzle wraps the error), and its constraint. */
function uniqueViolation(error: unknown): string | null {
  const found = [error, (error as { cause?: unknown } | null)?.cause].find(
    (e): e is { code: string; constraint?: string } =>
      typeof e === "object" && e !== null && (e as { code?: unknown }).code === "23505",
  );
  return found ? (found.constraint ?? "") : null;
}

export function forAccount(db: Queryable, accountId: AccountId) {
  const ownLog = (extra?: SQL) => and(eq(tummyLogs.accountId, accountId), extra);
  const ownSession = (extra?: SQL) => and(eq(sessions.accountId, accountId), extra);
  const ownLogin = (extra?: SQL) => and(eq(logins.accountId, accountId), extra);
  const ownBaby = (extra?: SQL) => and(eq(babies.accountId, accountId), extra);

  /**
   * The baby a time may point at (ADR 0026): `babyId` when it is one of this family's babies,
   * null when it is not (deleted, or another family's), undefined to leave the entry's baby alone.
   * Runs inside the account lock, so a baby cannot be deleted between this look and the write.
   */
  async function ownBabyOrNull(
    tx: Queryable,
    babyId: string | null | undefined,
  ): Promise<string | null | undefined> {
    if (babyId === undefined || babyId === null) return babyId;
    const rows = await tx
      .select({ id: babies.id })
      .from(babies)
      .where(ownBaby(eq(babies.id, babyId)))
      .limit(1);
    return rows[0]?.id ?? null;
  }

  /** Counts this family's babies: all rows, and the ones showing. */
  async function babyCounts(tx: Queryable): Promise<{ all: number; showing: number }> {
    const rows = await tx
      .select({
        all: count(),
        showing: sql<number>`count(*) FILTER (WHERE ${babies.hiddenAt} IS NULL)`.mapWith(Number),
      })
      .from(babies)
      .where(ownBaby());
    return { all: rows[0]?.all ?? 0, showing: rows[0]?.showing ?? 0 };
  }

  /** Runs a baby write under the account lock, turning a taken icon into its own answer. */
  async function babyWrite(
    work: (tx: Queryable) => Promise<BabyWriteResult>,
  ): Promise<BabyWriteResult> {
    try {
      const result = await lockedLogWrite(work);
      return result === NO_ACCOUNT ? { outcome: "no_account" } : result;
    } catch (error) {
      if (uniqueViolation(error) === "babies_account_id_icon_showing_key") {
        return { outcome: "icon_taken" };
      }
      throw error;
    }
  }

  /**
   * THE REV ORDER RULE (ADR 0009). Every write to this account's tummy logs runs here: in one
   * transaction that first locks this account's row, and only then takes the next rev and writes.
   * Two writes for one account therefore never overlap: the second waits for the first to commit.
   * So this account's writes commit in the same order as their rev numbers, and a phone that has
   * seen rev N can never later find a row with a smaller rev it has not seen. Without the lock,
   * write A could take rev 41, write B rev 42, B commit first, a phone pull and record 42, and
   * A's row 41 would never be sent to that phone.
   * Writes for different accounts do not wait for each other.
   */
  async function lockedLogWrite<T>(
    work: (tx: Queryable) => Promise<T>,
  ): Promise<T | typeof NO_ACCOUNT> {
    return db.transaction(async (tx) => {
      const locked = await tx
        .select({ id: accounts.id })
        .from(accounts)
        .where(eq(accounts.id, accountId))
        .for("update");
      if (locked.length === 0) {
        return NO_ACCOUNT;
      }
      return work(tx);
    });
  }

  return {
    accountId,

    logs: {
      /**
       * Sync: entries changed after `afterRev`, oldest change first, at most `limit` of them.
       * One statement, so it reads one consistent picture of the table. `latestRev` comes from the
       * rows this statement saw, never from the counter: the counter can be ahead of rows that
       * are still being written, and a phone told that number would skip them.
       */
      async changesSince(afterRev: number, limit: number): Promise<LogChanges> {
        const rows = await db
          .select()
          .from(tummyLogs)
          .where(ownLog(gt(tummyLogs.rev, afterRev)))
          .orderBy(asc(tummyLogs.rev))
          .limit(limit + 1);
        const entries = rows.slice(0, limit);
        return {
          entries,
          latestRev: entries.at(-1)?.rev ?? afterRev,
          more: rows.length > limit,
        };
      },

      /** Entries changed after `afterRev` (0 for all), oldest change first. */
      list(afterRev = 0): Promise<TummyLog[]> {
        return db
          .select()
          .from(tummyLogs)
          .where(ownLog(gt(tummyLogs.rev, afterRev)))
          .orderBy(asc(tummyLogs.rev));
      },

      async get(id: string): Promise<TummyLog | undefined> {
        const rows = await db
          .select()
          .from(tummyLogs)
          .where(ownLog(eq(tummyLogs.id, id)))
          .limit(1);
        return rows[0];
      },

      /** Adds an entry for this account, under the account lock. The counter stamps its rev. */
      async insert(values: NewTummyLog): Promise<TummyLog> {
        const row = await lockedLogWrite(async (tx) => {
          const rows = await tx
            .insert(tummyLogs)
            .values({
              id: values.id,
              startedAt: values.startedAt,
              durationSeconds: values.durationSeconds,
              caregiverId: values.caregiverId ?? null,
              accountId,
              rev: nextRev,
            })
            .returning();
          return rows[0];
        });
        if (row === NO_ACCOUNT || row === undefined) {
          throw new Error("Insert stored no row.");
        }
        return row;
      },

      /**
       * PUT /api/logs/:id. Creates the entry, or replaces it if this account already has it, and
       * brings it back if it was deleted ("undo"). Every call is a new write with a new rev, so
       * the last write to reach the server wins (ADR 0005).
       *
       * One statement does both halves: INSERT, or on an ID that already exists, UPDATE. The
       * UPDATE half has its own account filter, so an ID that belongs to another account is
       * left untouched, no row comes back, and the answer is not_found.
       */
      async put(values: NewTummyLog, now: Date): Promise<LogWriteResult> {
        const result = await lockedLogWrite(async (tx): Promise<LogWriteResult> => {
          const babyId = await ownBabyOrNull(tx, values.babyId);
          const rows = await tx
            .insert(tummyLogs)
            .values({
              id: values.id,
              accountId,
              startedAt: values.startedAt,
              durationSeconds: values.durationSeconds,
              // Only used when the entry is new: the UPDATE half below leaves it as it was.
              caregiverId: values.caregiverId ?? null,
              babyId: babyId ?? null,
              rev: nextRev,
              updatedAt: now,
              deletedAt: null,
            })
            .onConflictDoUpdate({
              target: tummyLogs.id,
              set: {
                startedAt: sql`excluded.started_at`,
                durationSeconds: sql`excluded.duration_seconds`,
                rev: sql`excluded.rev`,
                updatedAt: sql`excluded.updated_at`,
                deletedAt: null,
                // Missing from the request: the entry keeps its baby (undo keeps it too).
                ...(babyId !== undefined && { babyId: sql`excluded.baby_id` }),
              },
              setWhere: eq(tummyLogs.accountId, accountId),
            })
            .returning();
          const entry = rows[0];
          return entry ? { outcome: "written", entry } : { outcome: "not_found" };
        });
        return result === NO_ACCOUNT ? { outcome: "no_account" } : result;
      },

      /**
       * PUT /api/logs/:id with If-Match: * (ADR 0016), the phone's "Change this time". Changes
       * the entry only if this account has it and it is not deleted: one UPDATE, filtered by the
       * account, the ID and deleted_at IS NULL. It never inserts and never brings a deleted entry
       * back, so an edit that reaches the server after another phone deleted the entry changes
       * nothing and answers not_live. Who logged it is never touched. A new rev, as for any write.
       */
      async edit(
        values: Pick<NewTummyLog, "id" | "startedAt" | "durationSeconds" | "babyId">,
        now: Date,
      ): Promise<LogWriteResult> {
        const result = await lockedLogWrite(async (tx): Promise<LogWriteResult> => {
          const babyId = await ownBabyOrNull(tx, values.babyId);
          const rows = await tx
            .update(tummyLogs)
            .set({
              startedAt: values.startedAt,
              durationSeconds: values.durationSeconds,
              // Sent only when the baby changed, so two people fixing two things both win.
              ...(babyId !== undefined && { babyId }),
              rev: nextRev,
              updatedAt: now,
            })
            .where(ownLog(and(eq(tummyLogs.id, values.id), isNull(tummyLogs.deletedAt))))
            .returning();
          const entry = rows[0];
          return entry ? { outcome: "written", entry } : { outcome: "not_live" };
        });
        return result === NO_ACCOUNT ? { outcome: "no_account" } : result;
      },

      /**
       * DELETE /api/logs/:id. Marks the entry deleted with a new rev, so the delete reaches the
       * other phones. Deleting an entry that is already deleted changes nothing and answers
       * "unchanged" with the entry, so a resent delete is harmless.
       */
      async markDeleted(id: string, now: Date): Promise<LogWriteResult> {
        const result = await lockedLogWrite(async (tx): Promise<LogWriteResult> => {
          const rows = await tx
            .update(tummyLogs)
            .set({ deletedAt: now, rev: nextRev, updatedAt: now })
            .where(ownLog(and(eq(tummyLogs.id, id), isNull(tummyLogs.deletedAt))))
            .returning();
          const written = rows[0];
          if (written) {
            return { outcome: "written", entry: written };
          }
          const existing = await tx
            .select()
            .from(tummyLogs)
            .where(ownLog(eq(tummyLogs.id, id)))
            .limit(1);
          const entry = existing[0];
          return entry ? { outcome: "unchanged", entry } : { outcome: "not_found" };
        });
        return result === NO_ACCOUNT ? { outcome: "no_account" } : result;
      },

      /**
       * Changes one of this account's entries and stamps it with the next rev. Returns undefined
       * when the entry does not exist for this account, including when another account owns it.
       */
      async update(id: string, changes: TummyLogChanges): Promise<TummyLog | undefined> {
        const row = await lockedLogWrite(async (tx) => {
          const rows = await tx
            .update(tummyLogs)
            .set({
              ...(changes.startedAt !== undefined && { startedAt: changes.startedAt }),
              ...(changes.durationSeconds !== undefined && {
                durationSeconds: changes.durationSeconds,
              }),
              ...(changes.deletedAt !== undefined && { deletedAt: changes.deletedAt }),
              rev: nextRev,
              updatedAt: sql`now()`,
            })
            .where(ownLog(eq(tummyLogs.id, id)))
            .returning();
          return rows[0];
        });
        return row === NO_ACCOUNT ? undefined : row;
      },
    },

    /** Baby profiles (ADR 0026): an icon and a color per baby, nothing else. */
    babies: {
      /** Every baby in the family, hidden ones too, in the order they were added. */
      list(): Promise<BabyRow[]> {
        return db
          .select()
          .from(babies)
          .where(ownBaby())
          .orderBy(asc(babies.createdAt), asc(babies.id));
      },

      /**
       * PUT /api/babies/:id. Adds the baby, or changes its icon and color. The ID is made on the
       * phone, so a resend is harmless. An ID that belongs to another family is left alone and
       * answers not_found. A new baby must fit under both limits; an icon must be free among
       * the family's showing babies.
       */
      async put(
        id: string,
        values: { icon: BabyIcon; color: BabyColor },
      ): Promise<BabyWriteResult> {
        return babyWrite(async (tx) => {
          const mine = await tx
            .select({ hiddenAt: babies.hiddenAt })
            .from(babies)
            .where(ownBaby(eq(babies.id, id)))
            .limit(1);
          if (mine.length === 0) {
            const counts = await babyCounts(tx);
            if (counts.all >= BABIES_MAX || counts.showing >= BABIES_SHOWING_MAX) {
              return { outcome: "too_many" };
            }
          }
          const rows = await tx
            .insert(babies)
            .values({ id, accountId, icon: values.icon, color: values.color })
            .onConflictDoUpdate({
              target: babies.id,
              set: { icon: values.icon, color: values.color },
              setWhere: eq(babies.accountId, accountId),
            })
            .returning();
          const baby = rows[0];
          return baby ? { outcome: "written", baby } : { outcome: "not_found" };
        });
      },

      /**
       * PUT /api/babies/:id with If-Match: * (as ADR 0016 does for times): change the icon or
       * color of a baby this family has, and never add one. A change queued on an offline phone
       * therefore cannot bring back a baby the manager deleted. not_found when the family has no
       * such baby, the same for another family's ID.
       */
      async edit(
        id: string,
        values: { icon: BabyIcon; color: BabyColor },
      ): Promise<BabyWriteResult> {
        return babyWrite(async (tx) => {
          const rows = await tx
            .update(babies)
            .set({ icon: values.icon, color: values.color })
            .where(ownBaby(eq(babies.id, id)))
            .returning();
          const baby = rows[0];
          return baby ? { outcome: "written", baby } : { outcome: "not_found" };
        });
      },

      /**
       * "Stop showing this baby" (hidden true) or "Show again" (hidden false). The times stay.
       * Showing again must fit under the showing limit, and the icon must still be free.
       */
      async setHidden(id: string, hidden: boolean, now: Date): Promise<BabyWriteResult> {
        return babyWrite(async (tx) => {
          const mine = await tx
            .select({ hiddenAt: babies.hiddenAt })
            .from(babies)
            .where(ownBaby(eq(babies.id, id)))
            .limit(1);
          const current = mine[0];
          if (!current) return { outcome: "not_found" };
          if (!hidden && current.hiddenAt !== null) {
            const counts = await babyCounts(tx);
            if (counts.showing >= BABIES_SHOWING_MAX) return { outcome: "too_many" };
          }
          const rows = await tx
            .update(babies)
            // Hiding a hidden baby keeps the first time it was hidden.
            .set({ hiddenAt: hidden ? (current.hiddenAt ?? now) : null })
            .where(ownBaby(eq(babies.id, id)))
            .returning();
          const baby = rows[0];
          return baby ? { outcome: "written", baby } : { outcome: "not_found" };
        });
      },

      /**
       * "Delete this baby and their times", for good. Under the account lock, one write per time
       * marks it deleted (if it was not already) and clears its baby, with a new rev, so every
       * phone hears of it; then the baby row goes. The key on tummy_logs refuses the baby's delete
       * if any time still points at it (ADR 0026).
       */
      async remove(id: string, now: Date): Promise<"deleted" | "not_found" | "no_account"> {
        const result = await lockedLogWrite(async (tx) => {
          const mine = await tx
            .select({ id: babies.id })
            .from(babies)
            .where(ownBaby(eq(babies.id, id)))
            .limit(1);
          if (mine.length === 0) return "not_found" as const;
          await tx
            .update(tummyLogs)
            .set({
              deletedAt: sql`coalesce(${tummyLogs.deletedAt}, ${now})`,
              babyId: null,
              rev: nextRev,
              updatedAt: now,
            })
            .where(ownLog(eq(tummyLogs.babyId, id)));
          await tx.delete(babies).where(ownBaby(eq(babies.id, id)));
          return "deleted" as const;
        });
        return result === NO_ACCOUNT ? "no_account" : result;
      },
    },

    sessions: {
      list(): Promise<Session[]> {
        return db.select().from(sessions).where(ownSession());
      },

      /** Starts a session (a signed-in phone) for this account. Only the token's hash is kept. */
      async create(values: NewSession): Promise<void> {
        await db.insert(sessions).values({
          idHash: values.idHash,
          accountId,
          createdAt: values.createdAt,
          lastSeenAt: values.createdAt,
          expiresAt: values.expiresAt,
          loginId: values.loginId ?? null,
        });
      },

      /** Phones signed in with the family code: still good, and started by no owner login. */
      async countCodeSessions(now: Date, seenAfter: Date): Promise<number> {
        const rows = await db
          .select({ n: count() })
          .from(sessions)
          .where(
            ownSession(
              and(
                isNull(sessions.loginId),
                gt(sessions.expiresAt, now),
                gt(sessions.lastSeenAt, seenAfter),
              ),
            ),
          );
        return rows[0]?.n ?? 0;
      },

      /** Ends every family-code session (a new code or PIN: helpers sign in again). */
      async deleteCodeSessions(): Promise<number> {
        const rows = await db
          .delete(sessions)
          .where(ownSession(isNull(sessions.loginId)))
          .returning({ idHash: sessions.idHash });
        return rows.length;
      },

      /**
       * Ends every session this owner login started, except `keepIdHash` (the phone that just
       * changed the password stays signed in).
       */
      async deleteForLogin(loginId: string, keepIdHash?: string): Promise<number> {
        const rows = await db
          .delete(sessions)
          .where(
            ownSession(
              and(
                eq(sessions.loginId, loginId),
                keepIdHash === undefined ? undefined : ne(sessions.idHash, keepIdHash),
              ),
            ),
          )
          .returning({ idHash: sessions.idHash });
        return rows.length;
      },

      /**
       * A family-code phone just added an owner: the caregiver this phone had picked becomes the
       * owner's row (ADR 0015). Call it before the phone's code session is replaced by the new
       * owner session, which finds its caregiver through caregivers.login_id.
       */
      async handCaregiverToOwner(idHash: string, loginId: string): Promise<void> {
        await db.transaction(async (tx) => {
          const before = await tx
            .select({ caregiverId: sessions.caregiverId })
            .from(sessions)
            .where(ownSession(eq(sessions.idHash, idHash)))
            .limit(1);
          const caregiverId = before[0]?.caregiverId ?? null;
          // So the new owner is not asked "Who is using this phone?" again.
          if (caregiverId !== null) {
            const taken = await tx
              .select({ id: caregivers.id })
              .from(caregivers)
              .where(and(eq(caregivers.accountId, accountId), eq(caregivers.loginId, loginId)))
              .limit(1);
            if (taken.length === 0) {
              const promoted = await tx
                .update(caregivers)
                .set({ loginId })
                .where(
                  and(
                    eq(caregivers.accountId, accountId),
                    eq(caregivers.id, caregiverId),
                    isNull(caregivers.loginId),
                  ),
                )
                .returning({ id: caregivers.id });
              // A code session can never be the owner's row. Any other family-code phone that
              // had picked this person lets go of it, so it asks "Who is using this phone?" again.
              if (promoted.length > 0) {
                await tx
                  .update(sessions)
                  .set({ caregiverId: null })
                  .where(ownSession(eq(sessions.caregiverId, caregiverId)));
              }
            }
          }
        });
      },

      /** Sessions that are still good: not past their end, and used since `seenAfter`. */
      async countActive(now: Date, seenAfter: Date): Promise<number> {
        const rows = await db
          .select({ n: count() })
          .from(sessions)
          .where(ownSession(and(gt(sessions.expiresAt, now), gt(sessions.lastSeenAt, seenAfter))));
        return rows[0]?.n ?? 0;
      },

      /** Ends one of this account's sessions ("sign out" on this phone). */
      async deleteOne(idHash: string): Promise<void> {
        await db.delete(sessions).where(ownSession(eq(sessions.idHash, idHash)));
      },

      /** Ends every session of this account ("sign out everywhere"). Returns how many. */
      async deleteAll(): Promise<number> {
        const rows = await db
          .delete(sessions)
          .where(ownSession())
          .returning({ idHash: sessions.idHash });
        return rows.length;
      },
    },

    /**
     * The family's PIN and family code (ADR 0014). The owner manages these; a family with no
     * owner set its PIN at sign-up and its code cannot be shown again.
     */
    family: {
      async state(): Promise<{ pinSet: boolean; codeEncrypted: string | null } | undefined> {
        const rows = await db
          .select({ pinHash: accounts.pinHash, codeEncrypted: accounts.codeEncrypted })
          .from(accounts)
          .where(eq(accounts.id, accountId))
          .limit(1);
        const row = rows[0];
        return row ? { pinSet: row.pinHash !== null, codeEncrypted: row.codeEncrypted } : undefined;
      },

      /** The PIN hash, for checking a PIN this account's own session typed. */
      async setPin(pinHash: string): Promise<void> {
        await db
          .update(accounts)
          .set({ pinHash, failedAttempts: 0, lockedUntil: null })
          .where(eq(accounts.id, accountId));
      },

      /**
       * A new family code. Returns false when the new code's lookup is already another
       * family's (about 1 in 2^59): nothing changes, and the caller makes another.
       */
      async replaceCode(codeLookup: string, codeEncrypted: string): Promise<boolean> {
        try {
          await db
            .update(accounts)
            .set({ codeLookup, codeEncrypted, failedAttempts: 0, lockedUntil: null })
            .where(eq(accounts.id, accountId));
          return true;
        } catch (error) {
          if (uniqueViolation(error) === "accounts_code_lookup_key") return false;
          throw error;
        }
      },
    },

    /** This family's owner login (ADR 0014). At most one for now. */
    owner: {
      async get(): Promise<OwnerLogin | null> {
        const rows = await db
          .select({
            loginId: logins.id,
            hasPassword: sql<boolean>`${logins.passwordHash} IS NOT NULL`,
            provider: loginIdentities.provider,
          })
          .from(logins)
          .leftJoin(loginIdentities, eq(loginIdentities.loginId, logins.id))
          .where(ownLogin());
        const first = rows[0];
        if (!first) return null;
        const providers = rows
          .map((r) => r.provider)
          .filter((p): p is "google" | "microsoft" => p === "google" || p === "microsoft")
          .sort();
        return { loginId: first.loginId, hasPassword: first.hasPassword, providers };
      },

      async exists(): Promise<boolean> {
        const rows = await db.select({ id: logins.id }).from(logins).where(ownLogin()).limit(1);
        return rows.length > 0;
      },

      /** A family with no owner gets one, with an email and password. */
      async add(values: { emailLookup: string; passwordHash: string }): Promise<{
        result: AddOwnerResult;
        loginId?: string;
      }> {
        try {
          const [row] = await db
            .insert(logins)
            .values({ accountId, ...values })
            .returning({ id: logins.id });
          return row ? { result: "added", loginId: row.id } : { result: "already_owned" };
        } catch (error) {
          const constraint = uniqueViolation(error);
          if (constraint === "logins_account_id_key") return { result: "already_owned" };
          if (constraint === "logins_email_lookup_key") return { result: "email_taken" };
          throw error;
        }
      },

      /** A new password for this family's own login. */
      async setPassword(loginId: string, passwordHash: string): Promise<boolean> {
        const rows = await db
          .update(logins)
          .set({ passwordHash, failedAttempts: 0, lockedUntil: null })
          .where(ownLogin(and(eq(logins.id, loginId), isNotNull(logins.passwordHash))))
          .returning({ id: logins.id });
        return rows.length > 0;
      },

      /** Links a provider to this family's own login. */
      async linkIdentity(
        loginId: string,
        provider: "google" | "microsoft",
        subjectLookup: string,
      ): Promise<LinkIdentityResult> {
        const own = await db
          .select({ id: logins.id })
          .from(logins)
          .where(ownLogin(eq(logins.id, loginId)))
          .limit(1);
        if (own.length === 0) return "used_elsewhere";
        try {
          await db.insert(loginIdentities).values({ loginId, provider, subjectLookup });
          return "linked";
        } catch (error) {
          const constraint = uniqueViolation(error);
          if (constraint === "login_identities_login_provider_key") return "already_linked";
          if (constraint === "login_identities_subject_lookup_key") return "used_elsewhere";
          throw error;
        }
      },
    },

    /**
     * Deletes this account for good, in one transaction: its tummy logs, its babies, its study
     * rows, its sessions and the account itself. Its audit events stay, unlinked (account_id becomes null), with an
     * account_deleted event among them, for the audit retention period (docs/data-map.md).
     */
    async deleteAccount(): Promise<void> {
      await db.transaction(async (tx) => {
        await tx.insert(auditEvents).values({ type: "account_deleted", accountId });
        await tx.delete(tummyLogs).where(eq(tummyLogs.accountId, accountId));
        // Its babies (ADR 0026), after the logs that point at them. The account would cascade too.
        await tx.delete(babies).where(eq(babies.accountId, accountId));
        // Its study participants, and with them their events (the foreign key cascades).
        // Keeping study data after an account is deleted is an IRB decision for Block 15.
        await tx.delete(studyParticipants).where(eq(studyParticipants.accountId, accountId));
        await tx.delete(sessions).where(eq(sessions.accountId, accountId));
        // Its caregivers' first names (ADR 0015). The account's foreign key would cascade too.
        await tx.delete(caregivers).where(eq(caregivers.accountId, accountId));
        // Its owner login, and with it the login's providers and reset links (the foreign keys
        // cascade). Deleting the account would cascade too; this says so out loud.
        await tx.delete(logins).where(eq(logins.accountId, accountId));
        await tx.delete(accounts).where(eq(accounts.id, accountId));
      });
    },

    /**
     * Research data (Block 10, ADR 0012). Only src/study calls these, and only while the study is
     * switched on. A participant belongs to this account; events reach the table only for this
     * account's participants who have not withdrawn.
     */
    study: {
      async addParticipant(values: NewStudyParticipant): Promise<StudyParticipant> {
        const [row] = await db
          .insert(studyParticipants)
          .values({ ...values, accountId })
          .returning();
        if (!row) throw new Error("insert returned no row");
        return row;
      },

      /**
       * This account's participants who have not withdrawn, out of the IDs given, each with
       * when they consented: nothing from before consent may be stored.
       */
      async activeParticipants(ids: string[]): Promise<Map<string, Date>> {
        if (ids.length === 0) return new Map();
        const rows = await db
          .select({ id: studyParticipants.id, consentedAt: studyParticipants.consentedAt })
          .from(studyParticipants)
          .where(
            and(
              eq(studyParticipants.accountId, accountId),
              inArray(studyParticipants.id, ids),
              isNull(studyParticipants.withdrawnAt),
            ),
          );
        return new Map(rows.map((r) => [r.id, r.consentedAt]));
      },

      /**
       * Stores events whose participant is one of this account's, active, and that happened
       * after that participant consented. An event ID already stored for this account is
       * skipped, so a resent batch adds nothing. An ID stored for ANOTHER account counts as
       * refused, so the answer says nothing about other accounts' rows.
       */
      async insertEvents(
        rows: NewStudyEvent[],
        serverTime: Date,
      ): Promise<{ stored: number; alreadyStored: number }> {
        if (rows.length === 0) return { stored: 0, alreadyStored: 0 };
        const allowed = await this.activeParticipants([
          ...new Set(rows.map((r) => r.participantId)),
        ]);
        const own = rows.filter((r) => {
          const consentedAt = allowed.get(r.participantId);
          return consentedAt !== undefined && r.phoneTime >= consentedAt;
        });
        if (own.length === 0) return { stored: 0, alreadyStored: 0 };
        const inserted = await db
          .insert(studyEvents)
          .values(own.map((r) => ({ ...r, serverTime })))
          .onConflictDoNothing({ target: studyEvents.id })
          .returning({ id: studyEvents.id });
        const insertedIds = new Set(inserted.map((r) => r.id));
        const skipped = own.filter((r) => !insertedIds.has(r.id)).map((r) => r.id);
        if (skipped.length === 0) return { stored: inserted.length, alreadyStored: 0 };
        const mine = await db
          .select({ id: studyEvents.id })
          .from(studyEvents)
          .innerJoin(studyParticipants, eq(studyEvents.participantId, studyParticipants.id))
          .where(and(eq(studyParticipants.accountId, accountId), inArray(studyEvents.id, skipped)));
        return { stored: inserted.length, alreadyStored: mine.length };
      },

      /** This account's events, oldest first (tests and, in Block 15, the export). */
      listEvents(): Promise<StudyEventRow[]> {
        return db
          .select({
            id: studyEvents.id,
            participantId: studyEvents.participantId,
            type: studyEvents.type,
            lessonId: studyEvents.lessonId,
            screen: studyEvents.screen,
            itemId: studyEvents.itemId,
            contentVersion: studyEvents.contentVersion,
            value: studyEvents.value,
            phoneTime: studyEvents.phoneTime,
            serverTime: studyEvents.serverTime,
          })
          .from(studyEvents)
          .innerJoin(studyParticipants, eq(studyEvents.participantId, studyParticipants.id))
          .where(eq(studyParticipants.accountId, accountId))
          .orderBy(asc(studyEvents.phoneTime), asc(studyEvents.id));
      },
    },

    /**
     * Caregivers in this family (ADR 0015): the owner, and each helper who used the family code.
     * Every query filters on caregivers.account_id = this account. A session is tied to its
     * caregiver through caregivers.login_id (owner) or sessions.caregiver_id (family code).
     */
    caregivers: {
      /** Everyone in the family, oldest first. */
      list(): Promise<CaregiverRow[]> {
        return db
          .select()
          .from(caregivers)
          .where(eq(caregivers.accountId, accountId))
          .orderBy(asc(caregivers.createdAt), asc(caregivers.id));
      },

      /** The caregiver using this session, if they have picked or added themselves. */
      async current(session: CaregiverSession): Promise<CaregiverRow | undefined> {
        if (session.loginId !== null) {
          const rows = await db
            .select()
            .from(caregivers)
            .where(
              and(eq(caregivers.accountId, accountId), eq(caregivers.loginId, session.loginId)),
            )
            .limit(1);
          return rows[0];
        }
        const rows = await db
          .select({ caregiver: caregivers })
          .from(sessions)
          .innerJoin(caregivers, eq(caregivers.id, sessions.caregiverId))
          .where(
            and(
              ownSession(eq(sessions.idHash, session.idHash)),
              eq(caregivers.accountId, accountId),
              // A code session can never be the owner's row (ADR 0015).
              isNull(caregivers.loginId),
            ),
          )
          .limit(1);
        return rows[0]?.caregiver;
      },

      /**
       * "I'm new here": a new caregiver, tied to this session. An owner gets one row only, tied to
       * their login; a family-code phone may add a new person at any time (the phone changed
       * hands). At most CAREGIVERS_MAX helpers per family, plus the owner. Under the account lock, so two phones adding at
       * once cannot pass the limit.
       */
      async add(
        session: CaregiverSession,
        values: { displayName: string; relationship: CaregiverRelationship },
      ): Promise<AddCaregiverResult> {
        const result = await lockedLogWrite(async (tx): Promise<AddCaregiverResult> => {
          if (session.loginId !== null) {
            const mine = await tx
              .select({ id: caregivers.id })
              .from(caregivers)
              .where(
                and(eq(caregivers.accountId, accountId), eq(caregivers.loginId, session.loginId)),
              )
              .limit(1);
            if (mine.length > 0) return { outcome: "already_chosen" };
          }
          if (session.loginId === null) {
            // The limit counts helpers only, so a full family never locks its owner out of the
            // log: the owner's one row is always allowed (checked above).
            const counted = await tx
              .select({ n: count() })
              .from(caregivers)
              .where(and(eq(caregivers.accountId, accountId), isNull(caregivers.loginId)));
            if ((counted[0]?.n ?? 0) >= CAREGIVERS_MAX) return { outcome: "too_many" };
          }
          const [row] = await tx
            .insert(caregivers)
            .values({
              accountId,
              displayName: values.displayName,
              relationship: values.relationship,
              loginId: session.loginId,
            })
            .returning();
          if (!row) throw new Error("insert returned no row");
          if (session.loginId === null) {
            await tx
              .update(sessions)
              .set({ caregiverId: row.id })
              .where(ownSession(eq(sessions.idHash, session.idHash)));
          }
          return { outcome: "added", caregiver: row };
        });
        if (result === NO_ACCOUNT) throw new Error("The account is gone.");
        return result;
      },

      /**
       * "That's me": a family-code phone picks a caregiver who used the code before. Never the
       * owner's row. Answers undefined when the ID is not one of this family's helpers.
       */
      async choose(session: CaregiverSession, id: string): Promise<CaregiverRow | undefined> {
        if (session.loginId !== null) return undefined;
        const rows = await db
          .select()
          .from(caregivers)
          .where(
            and(
              eq(caregivers.accountId, accountId),
              eq(caregivers.id, id),
              isNull(caregivers.loginId),
            ),
          )
          .limit(1);
        const row = rows[0];
        if (!row) return undefined;
        await db
          .update(sessions)
          .set({ caregiverId: row.id })
          .where(ownSession(eq(sessions.idHash, session.idHash)));
        return row;
      },

      /** This caregiver finished the short start. The first time counts; later calls change nothing. */
      async markBasicsDone(id: string, now: Date): Promise<CaregiverRow | undefined> {
        const updated = await db
          .update(caregivers)
          .set({ basicsDoneAt: now })
          .where(
            and(
              eq(caregivers.accountId, accountId),
              eq(caregivers.id, id),
              isNull(caregivers.basicsDoneAt),
            ),
          )
          .returning();
        if (updated[0]) return updated[0];
        const rows = await db
          .select()
          .from(caregivers)
          .where(and(eq(caregivers.accountId, accountId), eq(caregivers.id, id)))
          .limit(1);
        return rows[0];
      },
    },

    audit: {
      async record(type: AuditEventType): Promise<void> {
        await db.insert(auditEvents).values({ type, accountId });
      },

      list(): Promise<AuditEvent[]> {
        return db
          .select()
          .from(auditEvents)
          .where(eq(auditEvents.accountId, accountId))
          .orderBy(asc(auditEvents.createdAt));
      },
    },
  };
}

export type AccountScope = ReturnType<typeof forAccount>;

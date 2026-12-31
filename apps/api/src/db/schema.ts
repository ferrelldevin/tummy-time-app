import { sql } from "drizzle-orm";
import {
  BABY_COLORS,
  BABY_ICONS,
  CAREGIVER_NAME_MAX,
  bornEarlyBands,
  childrenCountChoices,
  type BabyColor,
  type BabyIcon,
  firstChildChoices,
  infantAgeBands,
  languageChoices,
  relationshipChoices,
  studyEventSchemas,
} from "@tummy/shared";
import {
  bigint,
  check,
  foreignKey,
  index,
  type AnyPgColumn,
  integer,
  pgEnum,
  pgSequence,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

/**
 * The database tables. Every table and column here must also be listed in docs/data-map.md;
 * test/db/data-map.test.ts compares the live database to that page and fails on any difference.
 *
 * Only two modules may import the tables: src/db/account-scope.ts (every query on account-owned
 * rows) and src/db/seed.ts (made-up data). test/account-scope-guard.test.ts enforces that.
 *
 * To change a table: edit this file, run `pnpm --filter @tummy/api db:generate`, read the new
 * SQL file it writes under apps/api/drizzle/, and commit both.
 */

const timestamptz = (name: string) => timestamp(name, { withTimezone: true, mode: "date" });

/** The audit event types the data map allows. Nothing else can be stored. */
export const auditEventTypes = [
  "sign_up",
  "sign_in",
  "sign_in_failed",
  "lockout",
  "sign_out",
  "account_deleted",
  // Block 11 (ADR 0014): the owner sign-in and family sharing.
  "owner_added",
  "password_changed",
  "password_reset",
  "code_rotated",
  "pin_set",
  "identity_linked",
] as const;
export type AuditEventType = (typeof auditEventTypes)[number];
export const auditEventType = pgEnum("audit_event_type", auditEventTypes);

/** One counter for every write to tummy_logs (ADR 0005). Sync asks for "everything after rev N". */
export const tummyLogsRevSeq = pgSequence("tummy_logs_rev_seq", { startWith: 1, increment: 1 });

/** Hex SHA-256 / HMAC-SHA-256 output: 64 lowercase hex characters. */
const HEX_SHA256 = sql.raw(`'^[0-9a-f]{64}$'`);

export const accounts = pgTable(
  "accounts",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    codeLookup: text("code_lookup").notNull(),
    // Empty for a family made by an owner until the owner turns on sharing (ADR 0014).
    pinHash: text("pin_hash"),
    // The family code, encrypted so the owner can see it again (ADR 0014, src/auth/keys.ts).
    codeEncrypted: text("code_encrypted"),
    failedAttempts: integer("failed_attempts").notNull().default(0),
    lockedUntil: timestamptz("locked_until"),
    createdAt: timestamptz("created_at").notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("accounts_code_lookup_key").on(t.codeLookup),
    // A keyed hash is 64 hex characters, so a raw 12-character family code cannot be stored here.
    check("accounts_code_lookup_is_hex_sha256", sql`${t.codeLookup} ~ ${HEX_SHA256}`),
    // Only an Argon2id hash fits, so a raw 6-digit PIN cannot be stored here by mistake.
    check("accounts_pin_hash_is_argon2id", sql`${t.pinHash} LIKE '$argon2id$%'`),
    check("accounts_failed_attempts_range", sql`${t.failedAttempts} BETWEEN 0 AND 1000`),
    // "v1." then base64url nonce, ciphertext and tag: never a readable 12-character code.
    check(
      "accounts_code_encrypted_shape",
      sql`${t.codeEncrypted} ~ '^v1[.][A-Za-z0-9_-]{16}[.][A-Za-z0-9_-]{16,}[.][A-Za-z0-9_-]{22}$'`,
    ),
  ],
);

export const sessions = pgTable(
  "sessions",
  {
    idHash: text("id_hash").primaryKey(),
    accountId: uuid("account_id")
      .notNull()
      .references(() => accounts.id, { onDelete: "cascade" }),
    createdAt: timestamptz("created_at").notNull().defaultNow(),
    lastSeenAt: timestamptz("last_seen_at").notNull().defaultNow(),
    expiresAt: timestamptz("expires_at").notNull(),
    // The owner sign-in that started this session; empty for a family-code session (ADR 0014).
    loginId: uuid("login_id").references((): AnyPgColumn => logins.id, { onDelete: "cascade" }),
    // Which caregiver is using this family-code phone (ADR 0015). Empty until they pick or add
    // themselves; owner sessions use caregivers.login_id instead.
    caregiverId: uuid("caregiver_id").references((): AnyPgColumn => caregivers.id, {
      onDelete: "set null",
    }),
  },
  (t) => [
    index("sessions_account_id_idx").on(t.accountId),
    index("sessions_login_id_idx").on(t.loginId),
    index("sessions_expires_at_idx").on(t.expiresAt),
    check("sessions_id_hash_is_hex_sha256", sql`${t.idHash} ~ ${HEX_SHA256}`),
    check("sessions_expires_after_created", sql`${t.expiresAt} > ${t.createdAt}`),
    check("sessions_seen_after_created", sql`${t.lastSeenAt} >= ${t.createdAt}`),
  ],
);

export const tummyLogs = pgTable(
  "tummy_logs",
  {
    // Made on the phone (a random UUID), so there is no default: the server never invents one.
    id: uuid("id").primaryKey(),
    accountId: uuid("account_id")
      .notNull()
      .references(() => accounts.id, { onDelete: "cascade" }),
    startedAt: timestamptz("started_at").notNull(),
    durationSeconds: integer("duration_seconds").notNull(),
    // bigint in the database; read as a JS number, which is exact up to 2^53 writes.
    rev: bigint("rev", { mode: "number" })
      .notNull()
      .default(sql`nextval('tummy_logs_rev_seq')`),
    updatedAt: timestamptz("updated_at").notNull().defaultNow(),
    deletedAt: timestamptz("deleted_at"),
    // Who logged it (ADR 0015). Set by the server from the session on the first save only.
    caregiverId: uuid("caregiver_id").references((): AnyPgColumn => caregivers.id, {
      onDelete: "set null",
    }),
    // Which baby it was for (ADR 0026), picked on the phone. Empty for times saved before baby
    // profiles. The key below makes it a baby of the same family. A baby with times pointing at
    // it, deleted ones included, cannot be deleted: under the account lock the route first marks
    // each of its times deleted AND clears baby_id, with a new rev, so every phone hears of it,
    // then deletes the baby. (A silent ON DELETE SET NULL would change rows without a rev.)
    babyId: uuid("baby_id"),
  },
  (t) => [
    // "Everything for this account after rev N": the one query sync runs on every pull.
    index("tummy_logs_account_id_rev_idx").on(t.accountId, t.rev),
    // Each write gets its own number from the counter; two rows can never share one.
    uniqueIndex("tummy_logs_rev_key").on(t.rev),
    // Same limits Block 6 validates in the API (1 second to 2 hours). The database is the backstop.
    check("tummy_logs_duration_range", sql`${t.durationSeconds} BETWEEN 1 AND 7200`),
    // The baby belongs to the same family (ADR 0026). NO ACTION, checked at the end of the
    // statement, so deleting a whole family still works. An empty baby_id skips the check.
    foreignKey({
      name: "tummy_logs_baby_same_family_fk",
      columns: [t.accountId, t.babyId],
      foreignColumns: [babies.accountId, babies.id],
    }),
    index("tummy_logs_account_id_baby_id_idx").on(t.accountId, t.babyId),
  ],
);

export const auditEvents = pgTable(
  "audit_events",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    type: auditEventType("type").notNull(),
    // "If known": a failed sign-in for a code that matches no account has no account.
    // When an account is deleted its events stay, unlinked, for the audit retention period.
    accountId: uuid("account_id").references(() => accounts.id, { onDelete: "set null" }),
    createdAt: timestamptz("created_at").notNull().defaultNow(),
  },
  (t) => [
    index("audit_events_account_id_idx").on(t.accountId),
    index("audit_events_created_at_idx").on(t.createdAt),
  ],
);

/**
 * Owner sign-ins (ADR 0014). One per family for now (account_id is unique). The email is only
 * ever stored as a keyed hash, so a dump lists nobody's address (src/auth/keys.ts).
 */
export const logins = pgTable(
  "logins",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    accountId: uuid("account_id")
      .notNull()
      .references(() => accounts.id, { onDelete: "cascade" }),
    emailLookup: text("email_lookup"),
    passwordHash: text("password_hash"),
    failedAttempts: integer("failed_attempts").notNull().default(0),
    lockedUntil: timestamptz("locked_until"),
    createdAt: timestamptz("created_at").notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("logins_account_id_key").on(t.accountId),
    uniqueIndex("logins_email_lookup_key").on(t.emailLookup),
    check("logins_email_lookup_is_hex_sha256", sql`${t.emailLookup} ~ ${HEX_SHA256}`),
    check("logins_password_hash_is_argon2id", sql`${t.passwordHash} LIKE '$argon2id$%'`),
    // An email and a password come together, or neither (a provider-only owner).
    check(
      "logins_email_and_password_together",
      sql`(${t.emailLookup} IS NULL) = (${t.passwordHash} IS NULL)`,
    ),
    check("logins_failed_attempts_range", sql`${t.failedAttempts} BETWEEN 0 AND 1000`),
  ],
);

/** The "sign in with" providers the database accepts (src/auth/oidc.ts names the same two). */
export const loginProviders = ["google", "microsoft"] as const;

/** One row per provider linked to an owner sign-in. Only a keyed hash of the provider's number. */
export const loginIdentities = pgTable(
  "login_identities",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    loginId: uuid("login_id")
      .notNull()
      .references(() => logins.id, { onDelete: "cascade" }),
    provider: text("provider").notNull(),
    subjectLookup: text("subject_lookup").notNull(),
    createdAt: timestamptz("created_at").notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("login_identities_subject_lookup_key").on(t.subjectLookup),
    // One account per provider per owner.
    uniqueIndex("login_identities_login_provider_key").on(t.loginId, t.provider),
    check(
      "login_identities_provider",
      sql`${t.provider} IN ${sql.raw(`(${loginProviders.map((p) => `'${p}'`).join(", ")})`)}`,
    ),
    check("login_identities_subject_lookup_is_hex_sha256", sql`${t.subjectLookup} ~ ${HEX_SHA256}`),
  ],
);

/** Reset links (ADR 0014). Only used once a mail service is configured. */
export const passwordResets = pgTable(
  "password_resets",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    loginId: uuid("login_id")
      .notNull()
      .references(() => logins.id, { onDelete: "cascade" }),
    tokenHash: text("token_hash").notNull(),
    expiresAt: timestamptz("expires_at").notNull(),
    usedAt: timestamptz("used_at"),
    createdAt: timestamptz("created_at").notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("password_resets_token_hash_key").on(t.tokenHash),
    index("password_resets_login_id_idx").on(t.loginId),
    check("password_resets_token_hash_is_hex_sha256", sql`${t.tokenHash} ~ ${HEX_SHA256}`),
    check("password_resets_expires_after_created", sql`${t.expiresAt} > ${t.createdAt}`),
  ],
);

/** A check that a text column holds one of a fixed list (or is null). */
const oneOf = (values: readonly string[]) =>
  sql.raw(`(${values.map((v) => `'${v.replace(/'/g, "''")}'`).join(", ")})`);

/**
 * Caregivers in a family (ADR 0015): the owner, and each helper who used the family code. A first
 * name or nickname and who they are to the baby, nothing else.
 */
export const caregivers = pgTable(
  "caregivers",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    accountId: uuid("account_id")
      .notNull()
      .references(() => accounts.id, { onDelete: "cascade" }),
    displayName: text("display_name").notNull(),
    relationship: text("relationship").$type<(typeof relationshipChoices)[number]>().notNull(),
    loginId: uuid("login_id").references((): AnyPgColumn => logins.id, { onDelete: "set null" }),
    basicsDoneAt: timestamptz("basics_done_at"),
    createdAt: timestamptz("created_at").notNull().defaultNow(),
  },
  (t) => [
    index("caregivers_account_id_idx").on(t.accountId),
    // One caregiver row per owner sign-in.
    uniqueIndex("caregivers_login_id_key").on(t.loginId),
    check(
      "caregivers_display_name_length",
      sql`char_length(${t.displayName}) BETWEEN 1 AND ${sql.raw(String(CAREGIVER_NAME_MAX))}`,
    ),
    // One line, no control or invisible formatting characters (the API checks the same).
    check("caregivers_display_name_one_line", sql`${t.displayName} !~ '[[:cntrl:]]'`),
    check("caregivers_display_name_trimmed", sql`${t.displayName} = btrim(${t.displayName})`),
    check("caregivers_relationship", sql`${t.relationship} IN ${oneOf(relationshipChoices)}`),
  ],
);

/**
 * One row per baby in a family (ADR 0026): an icon and a color, no name, no birth date, no age.
 * The allowed words are one list each in packages/shared/src/babies.ts. The database checks the
 * same lists, so swapping the icon set is one list change plus the migration db:generate writes.
 */
export const babies = pgTable(
  "babies",
  {
    // Made on the phone (a random UUID), like a tummy time, so a resend is harmless.
    id: uuid("id").primaryKey(),
    accountId: uuid("account_id")
      .notNull()
      .references(() => accounts.id, { onDelete: "cascade" }),
    icon: text("icon").$type<BabyIcon>().notNull(),
    color: text("color").$type<BabyColor>().notNull(),
    // Set when the family chose "Stop showing this baby". The app never asks why.
    hiddenAt: timestamptz("hidden_at"),
    createdAt: timestamptz("created_at").notNull().defaultNow(),
  },
  (t) => [
    // The target of tummy_logs' same-family key (account_id, baby_id). Also serves "this family's
    // babies", so no separate account_id index.
    uniqueIndex("babies_account_id_id_key").on(t.accountId, t.id),
    // An icon is used once among a family's showing babies, so color is never the only way to
    // tell two babies apart. A hidden baby frees its icon.
    uniqueIndex("babies_account_id_icon_showing_key")
      .on(t.accountId, t.icon)
      .where(sql`${t.hiddenAt} IS NULL`),
    check("babies_icon", sql`${t.icon} IN ${oneOf(BABY_ICONS)}`),
    check("babies_color", sql`${t.color} IN ${oneOf(BABY_COLORS)}`),
  ],
);

/**
 * Research tables (Block 10, ADR 0012, docs/data-map.md). Nothing is written to them unless the
 * study is switched on, which needs a recorded IRB approval (src/study/config.ts).
 *
 * One row per caregiver who consented, inside a family account. The caregiver picks who they
 * are (relationship) at consent (Block 15). Fixed choices and ranges only.
 */
export const studyParticipants = pgTable(
  "study_participants",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    accountId: uuid("account_id")
      .notNull()
      .references(() => accounts.id, { onDelete: "cascade" }),
    consentVersion: integer("consent_version").notNull(),
    consentedAt: timestamptz("consented_at").notNull(),
    withdrawnAt: timestamptz("withdrawn_at"),
    relationship: text("relationship").notNull(),
    firstChild: text("first_child"),
    childrenCount: text("children_count"),
    infantAgeBand: text("infant_age_band"),
    bornEarlyBand: text("born_early_band"),
    language: text("language"),
  },
  (t) => [
    index("study_participants_account_id_idx").on(t.accountId),
    check(
      "study_participants_relationship",
      sql`${t.relationship} IN ${oneOf(relationshipChoices)}`,
    ),
    check("study_participants_first_child", sql`${t.firstChild} IN ${oneOf(firstChildChoices)}`),
    check(
      "study_participants_children_count",
      sql`${t.childrenCount} IN ${oneOf(childrenCountChoices)}`,
    ),
    check("study_participants_infant_age", sql`${t.infantAgeBand} IN ${oneOf(infantAgeBands)}`),
    check("study_participants_born_early", sql`${t.bornEarlyBand} IN ${oneOf(bornEarlyBands)}`),
    check("study_participants_language", sql`${t.language} IN ${oneOf(languageChoices)}`),
    check("study_participants_consent_version", sql`${t.consentVersion} >= 1`),
  ],
);

/** The event names src/study may store: the built list in @tummy/shared, and nothing else. */
export const studyEventTypes = Object.keys(studyEventSchemas);

/** Lowercase words joined by dashes, as content files name lessons and items. */
const SLUG = sql.raw(`'^[a-z0-9]+(-[a-z0-9]+)*$'`);

export const studyEvents = pgTable(
  "study_events",
  {
    // Made on the phone (a random UUID), so a resent event is recognised and stored once.
    id: uuid("id").primaryKey(),
    participantId: uuid("participant_id")
      .notNull()
      .references(() => studyParticipants.id, { onDelete: "cascade" }),
    type: text("type").notNull(),
    lessonId: text("lesson_id"),
    screen: integer("screen"),
    itemId: text("item_id"),
    contentVersion: integer("content_version"),
    value: text("value"),
    phoneTime: timestamptz("phone_time").notNull(),
    serverTime: timestamptz("server_time").notNull().defaultNow(),
  },
  (t) => [
    index("study_events_participant_id_idx").on(t.participantId),
    check("study_events_type", sql`${t.type} IN ${oneOf(studyEventTypes)}`),
    check(
      "study_events_lesson_id",
      sql`${t.lessonId} ~ ${SLUG} AND char_length(${t.lessonId}) <= 64`,
    ),
    check("study_events_item_id", sql`${t.itemId} ~ ${SLUG} AND char_length(${t.itemId}) <= 64`),
    check("study_events_screen", sql`${t.screen} BETWEEN 1 AND 12`),
    check("study_events_content_version", sql`${t.contentVersion} BETWEEN 1 AND 9999`),
    // The database backstop against free text: no spaces, no capitals, short. Fixed choices,
    // numbers, version strings and comma-joined tags fit; a sentence or a name with a space does not.
    check("study_events_value", sql`${t.value} ~ '^[a-z0-9.+,-]{1,200}$'`),
  ],
);

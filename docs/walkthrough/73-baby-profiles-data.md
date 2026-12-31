# Baby profiles, part 1: the data map, the table and one list of icons

A family with twins or triplets needs each baby's tummy times kept apart. This chapter is the first of four small pull requests (ADR 0026). It adds only the stored shape: a `babies` table, a `baby_id` on each tummy time, the data map rows for both, and one shared list of icon and color words. No route, no screen and no phone code yet.

**Where this stands.** Draft pull request. Checked with the shared and API unit tests against a real PostgreSQL 16 database (the data map test compares the live database with the map both ways), types, lint and formatting. Nothing a user sees has changed.

## 1. What was built

| Item | Where |
|---|---|
| Icon and color words, the showing limit, and their checks | `packages/shared/src/babies.ts`, exported from `index.ts` |
| Tests for the lists | `packages/shared/test/babies.test.ts` |
| `babies` table and `tummy_logs.baby_id` | `apps/api/src/db/schema.ts` |
| Migration | `apps/api/drizzle/0004_babies.sql` (made by `pnpm --filter @tummy/api db:generate`) |
| Data map rows | `docs/data-map.md`: `### babies`, the `baby_id` row, the phone rows, the study sentence, how long we keep it |
| The account guard knows the new table | `apps/api/test/account-scope-guard.test.ts` |
| The data map test expects the new table | `apps/api/test/db/data-map.test.ts` |
| What the database itself refuses | `apps/api/test/db/babies.test.ts` |
| The phone reads log answers with a field it does not know | `packages/shared/src/logs.ts` (`logEntryReadSchema`, `logsPageReadSchema`), `apps/web/src/log/engine.ts`, `packages/shared/test/logs.test.ts` |
| The privacy page's two server lines | `apps/web/src/strings/en.ts` (`privacy.saved.log`, `privacy.saved.babies`), `apps/web/src/privacy/privacy-coverage.ts` |
| Decision record | `docs/adr/0026-baby-profiles.md` |

## 2. Why this way

**An icon and a color, never a name.** The client asked for no personal information. A name, a birth date or a photo would be. An icon word like "fox" with a color word like "sage" tells two babies apart and says nothing about who they are.

**The table ships with the map.** `data-map.test.ts` reads the live database after migrations and fails on any table or column the map does not list, and on any map field the database does not have. So the map, the schema and the migration must change together.

**One list, checked in the database too.** The icon set still waits on Devin's pick. The words live in one list in `packages/shared`, and the database checks the same list with `IN (...)`, like every other fixed choice in the schema. Swapping the set is one list change; `db:generate` writes the new check. A first draft checked only the shape of a word (lowercase letters). The review showed that would let a baby's name sit in the icon column, so the list check came back.

**One icon per showing baby, in the database.** Two phones could add a baby at the same moment. A partial unique index makes the second one fail, whatever the API does, so color is never the only difference between two babies.

**The database keeps a time's baby in the same family.** The key is on two columns, `(account_id, baby_id)`, pointing at `babies (account_id, id)`. A time can never point at another family's baby, even if a route forgot to check. An empty `baby_id` skips the check (the SQL rule called `MATCH SIMPLE`).

**A baby with times cannot be deleted.** A first draft emptied `baby_id` with `ON DELETE SET NULL`. The review found the catch: sync sends "everything after rev N", and that silent change gives the row no new `rev`, so other phones would never hear of it. Now the key is `NO ACTION`. A deleted time still points at its baby: it stays as a marked row so phones that were offline hear of the delete. So the delete route (next pull request), under the account lock, does one write per time that marks it deleted and clears `baby_id`, with a new `rev`, then deletes the baby row. A second review caught that "delete the times the normal way" would never be enough. `NO ACTION` is checked at the end of the statement, so deleting a whole family, which removes times and babies together, still works.

## 3. The steps, in order

### 3.1 The shared lists (`packages/shared/src/babies.ts`)

New file. The part that matters:

```ts
export const BABY_ICONS = [
  "bear", "bunny", "cat", "dog", "elephant", "fish",
  "fox", "frog", "penguin", "snail", "squirrel", "whale",
] as const;

export const BABY_COLORS = ["sage", "sun", "teal", "lilac", "clay", "sky"] as const;

export const BABIES_SHOWING_MAX = BABY_ICONS.length;

```

`BABIES_SHOWING_MAX` equals the number of icons because an icon is used once among showing babies: a thirteenth would have no icon left.

### 3.2 The table (`apps/api/src/db/schema.ts`)

Old: no `babies` table. New:

```ts
export const babies = pgTable(
  "babies",
  {
    id: uuid("id").primaryKey(),
    accountId: uuid("account_id").notNull().references(() => accounts.id, { onDelete: "cascade" }),
    icon: text("icon").$type<BabyIcon>().notNull(),
    color: text("color").$type<BabyColor>().notNull(),
    hiddenAt: timestamptz("hidden_at"),
    createdAt: timestamptz("created_at").notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("babies_account_id_id_key").on(t.accountId, t.id),
    uniqueIndex("babies_account_id_icon_showing_key")
      .on(t.accountId, t.icon)
      .where(sql`${t.hiddenAt} IS NULL`),
    check("babies_icon", sql`${t.icon} IN ${oneOf(BABY_ICONS)}`),
    check("babies_color", sql`${t.color} IN ${oneOf(BABY_COLORS)}`),
  ],
);
```

The `id` has no default: the phone makes it, like a tummy time's, so sending the same baby twice is harmless. `babies_account_id_id_key` looks odd, since `id` alone is already unique: it exists so `tummy_logs` can point at the pair `(account_id, id)`, which Postgres allows only for a unique set of columns.

### 3.3 The column (`tummy_logs.baby_id`)

Old, the last column of `tummyLogs`:

```ts
caregiverId: uuid("caregiver_id").references((): AnyPgColumn => caregivers.id, {
  onDelete: "set null",
}),
```

New, one more after it, with no key of its own:

```ts
babyId: uuid("baby_id"),
```

And in the table's list of checks and indexes, after `tummy_logs_duration_range`:

```ts
foreignKey({
  name: "tummy_logs_baby_same_family_fk",
  columns: [t.accountId, t.babyId],
  foreignColumns: [babies.accountId, babies.id],
}),
index("tummy_logs_account_id_baby_id_idx").on(t.accountId, t.babyId),
```

The index serves "this baby's times" and the key's checks.

### 3.4 The migration

```bash
pnpm --filter @tummy/api db:generate
```

Drizzle writes the SQL from the schema. Rename the file to `0004_babies.sql` and change its `tag` in `drizzle/meta/_journal.json` to match. Read the SQL: it creates the table with both word checks, adds the column, the two keys and the three indexes, and nothing else.

### 3.5 The data map (`docs/data-map.md`)

Five changes, each worded as Devin approved in the baby profiles plan:

- A `### babies` section under the server tables, with one row per column.
- A `baby_id` row in `### tummy_logs`.
- The IndexedDB row and the `tummy-plan` row say what the phone will keep per baby.
- The study sentence: baby profiles are never joined to study tables.
- How long we keep it: until the family deletes the baby or the family.

The icon row names the list's file, so the map stays right when the set is swapped.

### 3.6 The tests that guard the new table

`account-scope-guard.test.ts` fails if any file other than `db/account-scope.ts` touches a guarded table. Old:

```ts
  caregivers: "caregivers",
};
```

New:

```ts
  caregivers: "caregivers",
  // ADR 0026: baby profiles.
  babies: "babies",
};
```

The SQL pattern in the same file gains `|babies`. `data-map.test.ts` now expects `babies` in its table list. One of its own self-tests used a made-up table called `babies` to prove the check bites; it now uses `baby_names`, a table that must never exist.

A new file, `test/db/babies.test.ts`, proves what the database refuses on its own, with made-up rows: a name in the icon or color column; a second showing baby with the same icon (a hidden one frees it); a time pointing at another family's baby; deleting a baby that still has times, even times already marked deleted. Marking them deleted and clearing `baby_id` lets the baby go. And deleting a family removes its babies and their times.

### 3.7 The privacy page

`PrivacyNotice.test.tsx` reads the data map's server tables and the schema's tables, and fails unless each has a line on the "Your privacy" page (`privacy-coverage.ts`). So the new table brings its line. Old:

```ts
log: "Each tummy time: when it started, how long it lasted, and who logged it.",
```

New:

```ts
log: "Each tummy time: when it started, how long it lasted, which baby it was for, and who logged it.",
babies: "An icon and a color for each baby, so you can tell their times apart.",
```

and `babies: ["babies"]` in `SERVER_TABLES`. The words are the plan's, as approved. The lines about the phone and about hiding or deleting a baby wait for the screens.

### 3.8 The phone reads answers loosely, one step early

The phone read every log answer with a strict schema, which refuses any field it does not know. Part 2 makes the server send `babyId` on every time. An app that was already open would then refuse every page of the log and stop syncing, and so would this build's demo if part 2 were ever rolled back. So the phone learns to ignore new fields here, one step before the server sends one. In `logs.ts`, new:

```ts
export const logEntryReadSchema = z.object(logEntrySchema.shape);
export const logsPageReadSchema = z.object({
  ...logsPageSchema.shape,
  entries: z.array(logEntryReadSchema).max(LOG_PAGE_SIZE),
});
```

`z.object` drops a field it does not know; `z.strictObject` refuses it. In `engine.ts`, old:

```ts
import { logEntrySchema, logsPageSchema, type LogEntry, type PutLogBody } from "@tummy/shared";
```

New: the two read schemas, used in the same three places. The API still answers with the strict schemas, and every request body stays strict.

## 4. Build it yourself, and run it

Runs in: a terminal, in the repo folder, with PostgreSQL 16 or newer running locally

```bash
cp .env.example .env            # then fill in the two DB_ passwords with made-up values
set -a; . ./.env; set +a
PGHOST=127.0.0.1 PGUSER=postgres bash infra/db/init-roles.sh
pnpm install
pnpm build:shared
pnpm --filter @tummy/shared test
pnpm --filter @tummy/api test   # runs the migrations, then the data map test
pnpm lint
```

To see the table: `psql -h 127.0.0.1 -U tummy_migrator tummy_time -c '\d babies'`.

## 5. To take it back

Revert this pull request. Before any real family exists, drop the table and column with a down migration, or recreate the database from the earlier migrations. No phone holds baby data yet.

## 6. Left open

- The icon set waits on Devin's pick. Swapping it changes `BABY_ICONS`, the pictures, and a generated migration.
- The new key on `tummy_logs` checks every row while it is added. Fine with no live data; on a live database add it `NOT VALID`, then validate it.
- The two new colors (clay, sky) get their shades, checked for contrast day and night, with the screens.
- Routes, the family check and the showing limit come next, in part 2.

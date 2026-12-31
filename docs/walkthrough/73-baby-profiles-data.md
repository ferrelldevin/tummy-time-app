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
| Decision record | `docs/adr/0026-baby-profiles.md` |

## 2. Why this way

**An icon and a color, never a name.** The client asked for no personal information. A name, a birth date or a photo would be. An icon word like "fox" with a color word like "sage" tells two babies apart and says nothing about who they are.

**The table ships with the map.** `data-map.test.ts` reads the live database after migrations and fails on any table or column the map does not list, and on any map field the database does not have. So the map, the schema and the migration must change together.

**One list, checked by shape in the database.** The icon set is still a pick on the review board. If the database listed the twelve words in a `CHECK`, swapping the set would need a migration. Instead the database checks only that each word is 1 to 20 lowercase letters, and the API (next pull request) checks the exact list from `packages/shared`. Swapping the set is one edit.

**One icon per showing baby, in the database.** Two phones could add a baby at the same moment. A partial unique index makes the second one fail, whatever the API does, so color is never the only difference between two babies.

**`baby_id` is emptied, not cascaded, when a baby is deleted.** A tummy time is never lost because a baby row went away. Deleting a baby on purpose will delete that baby's times first, in the route (next pull request); the `SET NULL` is the safety net.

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

export const BABY_WORD_PATTERN = /^[a-z]{1,20}$/;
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
    icon: text("icon").notNull(),
    color: text("color").notNull(),
    hiddenAt: timestamptz("hidden_at"),
    createdAt: timestamptz("created_at").notNull().defaultNow(),
  },
  (t) => [
    index("babies_account_id_idx").on(t.accountId),
    uniqueIndex("babies_account_id_icon_showing_key")
      .on(t.accountId, t.icon)
      .where(sql`${t.hiddenAt} IS NULL`),
    check("babies_icon_shape", sql`${t.icon} ~ ${sql.raw(`'${BABY_WORD_PATTERN.source}'`)}`),
    check("babies_color_shape", sql`${t.color} ~ ${sql.raw(`'${BABY_WORD_PATTERN.source}'`)}`),
  ],
);
```

The `id` has no default: the phone makes it, like a tummy time's, so sending the same baby twice is harmless.

### 3.3 The column (`tummy_logs.baby_id`)

Old, the last column of `tummyLogs`:

```ts
caregiverId: uuid("caregiver_id").references((): AnyPgColumn => caregivers.id, {
  onDelete: "set null",
}),
```

New, one more after it:

```ts
babyId: uuid("baby_id").references((): AnyPgColumn => babies.id, { onDelete: "set null" }),
```

### 3.4 The migration

```bash
pnpm --filter @tummy/api db:generate
```

Drizzle writes the SQL from the schema. Rename the file to `0004_babies.sql` and change its `tag` in `drizzle/meta/_journal.json` to match. Read the SQL: it creates the table with both checks, adds the column, the two foreign keys and the two indexes, and nothing else.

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

- The icon set: "Solid animals" is the pick on the review board, still open. Swapping it changes `BABY_ICONS` and the pictures only.
- The two new colors (clay, sky) get their shades, checked for contrast day and night, with the screens.
- Routes, the family check and the showing limit come next, in part 2.

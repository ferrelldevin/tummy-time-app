# Baby profiles, part 2: the server routes, the baby on each time, and phones that ignore new fields

Part 1 (chapter 73) added the `babies` table and `tummy_logs.baby_id`. This part lets the API use them: list, add, change, hide, show and delete babies, and say which baby a tummy time was for. The demo's pretend server follows the same rules. No screen changes.

**Where this stands.** Draft pull request on top of part 1. Checked with the shared, API (real PostgreSQL 16) and web unit tests, types, lint and formatting. Not tried on a real server.

## 1. What was built

| Item | Where |
|---|---|
| Request and answer shapes for babies; `babyId` on a time | `packages/shared/src/babies.ts`, `packages/shared/src/logs.ts` |
| Two error codes: `too_many_babies` (400), `icon_taken` (409) | `packages/shared/src/api-error.ts`, `apps/api/src/http/api-rules.ts` |
| The database side: list, add or change, hide or show, delete with its times; a time's baby checked inside the lock | `apps/api/src/db/account-scope.ts` |
| The routes | `apps/api/src/babies/routes.ts`, registered in `apps/api/src/app.ts` |
| `babyId` in and out of the log routes | `apps/api/src/logs/routes.ts` |
| The demo's pretend server | `apps/web/src/demo/demo-server.ts` |
| Tests | `apps/api/test/babies/babies.test.ts`, `packages/shared/test/logs.test.ts`, `apps/web/src/demo/demo-server.test.ts`, one line in `apps/api/test/logs/routes.test.ts` |
| Threat model row 7m, and row 8 now covers baby IDs | `docs/threat-model.md` |

## 2. Why this way

**Every baby write takes the account lock.** The same lock as every log write (ADR 0009). Two phones adding a 13th baby at once cannot both pass the count, and a baby cannot be deleted between "is this the family's baby?" and the time's write.

**A baby that is not the family's is "no baby", never an error.** If a phone sends a time for a baby that was deleted on another phone, refusing it would lose the time. So the server stores it with no baby. Another family's baby ID gets exactly the same answer, so it tells you nothing about that family.

**A missing `babyId` means "leave it".** An edit of the minutes sends no baby, so it keeps the baby another person set; Undo (a PUT without it) keeps it too. `null` clears it. This lets two people fix two different things on the same time and both win.

**Deleting a baby.** One `UPDATE` marks each of the baby's times deleted (keeping an earlier delete time), clears its baby and gives it a new rev, then the baby row goes. Every phone hears of each time through the normal sync. Part 1's database key refuses the delete if any time still points at the baby, so a route that forgot this step would fail loudly, not quietly.

**Phones already ignore new fields in answers (part 1).** The phone used to read every answer with a strict schema, so the day the server sends `babyId` an open older app would stop syncing. Part 1 switched the phone to `logEntryReadSchema` and `logsPageReadSchema`, one step before this part adds the field. A first draft put that switch in this pull request; the review showed that rolling this part back would then leave saved answers with `babyId` that the older, strict phone refuses. Requests stay strict.

**A change cannot bring a deleted baby back.** PUT adds a baby. A change sent later from an offline phone uses `If-Match: *`, as ADR 0016 does for times: the server changes the baby only if the family still has it, and answers 412 otherwise. Without this, a queued color change would re-create a baby the manager had deleted for good.

## 3. The steps, in order

### 3.1 Shared shapes

New in `babies.ts`:

```ts
export const putBabyBodySchema = z.strictObject({ icon: babyIconSchema, color: babyColorSchema });
export const babySchema = z.strictObject({
  id: babyIdSchema, icon: babyIconSchema, color: babyColorSchema,
  hidden: z.boolean(), createdAt: z.iso.datetime({ offset: true }),
});
export const babiesResponseSchema = z.strictObject({ babies: z.array(babySchema).max(BABIES_MAX) });
```

The phone gets `hidden` as true or false, not the time it was hidden.

In `logs.ts`, old:

```ts
export const putLogBodySchema = z.strictObject({
  startedAt: isoTime,
  durationSeconds: z.number().int().min(LOG_MIN_DURATION_SECONDS).max(LOG_MAX_DURATION_SECONDS),
});
```

New, one more line:

```ts
  babyId: logIdSchema.nullable().optional(),
```

`logEntrySchema` gains `babyId: z.uuid().nullable().optional()` (optional so the phone can read a server from before). The read schemas from part 1 follow it, so the phone now keeps `babyId` too.

### 3.2 The database side (`account-scope.ts`)

A helper looks up a time's baby inside the lock. Undefined stays undefined ("leave it"), and an ID that is not this family's becomes null:

```ts
async function ownBabyOrNull(tx, babyId) {
  if (babyId === undefined || babyId === null) return babyId;
  const rows = await tx.select({ id: babies.id }).from(babies)
    .where(ownBaby(eq(babies.id, babyId))).limit(1);
  return rows[0]?.id ?? null;
}
```

In `put`, old (the update half of the upsert):

```ts
set: { startedAt: ..., durationSeconds: ..., rev: ..., updatedAt: ..., deletedAt: null },
```

New, one conditional line:

```ts
...(babyId !== undefined && { babyId: sql`excluded.baby_id` }),
```

`edit` gets the same with `...(babyId !== undefined && { babyId })`.

`babies.put` inserts or, on an existing ID, updates only if the row is this family's (`setWhere`), the pattern `tummy_logs` already uses. Before inserting a new baby it counts all and showing babies. A taken icon raises the partial unique index's error, and `babyWrite` turns it into `icon_taken`.

`babies.remove`:

```ts
await tx.update(tummyLogs)
  .set({ deletedAt: sql`coalesce(${tummyLogs.deletedAt}, ${now})`, babyId: null, rev: nextRev, updatedAt: now })
  .where(ownLog(eq(tummyLogs.babyId, id)));
await tx.delete(babies).where(ownBaby(eq(babies.id, id)));
```

`nextRev` is `nextval(...)`, worked out once per row, so each time gets its own rev.

### 3.3 Routes (`babies/routes.ts`)

| Route | Who | Answers |
|---|---|---|
| `GET /api/babies` | Anyone in the family | `{ babies }`, hidden ones too |
| `PUT /api/babies/:id` | Anyone | Adds a baby. The baby; 409 `icon_taken`; 400 `too_many_babies`; 404 for another family's ID |
| `PUT /api/babies/:id` with `If-Match: *` | Anyone | Changes a baby the family has, never adds one. 412 for any other ID, another family's included |
| `POST /api/babies/:id/hide`, `/show` | Owner, or anyone in a family with no owner | The baby; 403 for a helper |
| `DELETE /api/babies/:id` | Same | `{ deleted: true }` |

### 3.4 The phone and the demo

The phone sends no `babyId` yet, so every edit leaves the baby as it is (part 3 adds it). The demo server mirrors the routes and the rules above, so the demo runs with no real server.

### 3.5 Tests

`apps/api/test/babies/babies.test.ts` covers:
- adding, changing and listing;
- names and unknown words refused;
- one icon among showing babies;
- both limits;
- hiding keeps times and frees the icon;
- deleting a baby's times with new revs (a phone that saw everything before hears of exactly those times);
- helpers refused hide, show and delete;
- another family's baby, as a baby and as a time's baby;
- a missing `babyId` keeps the baby through an edit and an undo.

`logs.test.ts` adds that the read schemas keep `babyId`, and that a request with an unknown field is refused. The baby tests also cover a change with `If-Match: *` (never adds; 412 for a new, deleted or other family's ID).

## 4. Build it yourself, and run it

Runs in: a terminal, in the repo folder, with the database from chapter 73

```bash
pnpm build:shared
pnpm --filter @tummy/shared test
pnpm --filter @tummy/api test
pnpm --filter @tummy/web test
pnpm lint
```

To try a route by hand, sign up in the dev app, then in the browser's console:

```js
await fetch("/api/babies/" + crypto.randomUUID(), {
  method: "PUT",
  headers: { "content-type": "application/json", "x-tummy-request": "1" },
  body: JSON.stringify({ icon: "fox", color: "sage" }),
}).then((r) => r.json());
```

## 5. To take it back

Revert this pull request. Part 1's table stays, empty. The phone already reads log answers loosely from part 1, so stored answers that carry `babyId` (in the demo's saved data, for one) still read after the revert. Reverting part 1 too would leave the demo's saved data unreadable for log sync until "Reset the demo"; revert part 2 alone.

## 6. Left open

- The phone keeps no babies yet and sends no `babyId`: part 3.
- No screen uses any of this: part 4.
- A test that no research event can carry a baby ID: the study's events have fixed fields, none of them an ID, but a test that says so comes with part 3.

# Baby profiles, part 3: the phone keeps the babies and the baby on each time

Parts 1 and 2 gave the server babies and a baby on each tummy time. This part teaches the phone: it reads the family's babies before the times, keeps them for offline use, keeps each time's baby, and sends a baby only when it changed. It also adds the calls and rules the screens will use. No screen changes yet; part 4 draws them.

**Where this stands.** Draft pull request on top of part 2. Checked with the web unit tests (the sync engine against a real IndexedDB in the test browser), shared tests, types, lint and formatting. Not tried on a real phone.

## 1. What was built

| Item | Where |
|---|---|
| The phone's copy: `babyId` on each entry; the babies list in the `meta` store | `apps/web/src/log/store.ts` |
| Sync: babies read before the times; the baby on add, edit and undo | `apps/web/src/log/engine.ts`, `useLogSync.ts` |
| The calls for babies (add, change, hide or show, delete, read again) and "give the earlier times to this baby" | `apps/web/src/babies/api.ts` |
| The rules the screens follow | `apps/web/src/babies/rules.ts` |
| A read schema for one baby | `packages/shared/src/babies.ts` |
| Tests | `apps/web/src/log/engine.test.ts` (6 new), `apps/web/src/babies/babies.test.ts` |

## 2. Why this way

**No new IndexedDB store, no version bump.** The babies list sits in the existing `meta` store under its own key. Raising the database version would mean an older build could not open the database, so rolling back would break the log.

**Babies first, then times, and the babies never stop the times.** One short list, read whole each time, before the log's pages. A time never arrives before its baby, and a baby hidden or deleted on another phone reaches this one the same way.
- A server from before baby profiles answers 404. That means "no babies", and the list kept here is dropped, so the screens stop offering a baby that server would refuse.
- An answer this phone cannot read keeps the list it has and goes on to the times. A first draft stopped the whole sync there; the review showed that a new icon set on the server would then have stopped every older phone's log.
- Only a sign-in that ended stops the sync.

**An older phone reads a newer icon set.** The phone reads a baby's icon and color as plain words (`babyReadSchema`), not as the fixed lists, and puts no limit on the list's length. A word it does not know gets a neutral picture on screen (part 4) and never counts as a taken icon.

**Send the baby only when it changed.** An edit of a time the server already has sends `babyId` only if it changed, so one person fixing the minutes and another fixing the baby both win. A save that may have to create the entry (its first save not confirmed yet) sends the baby, and sends `null` when the baby was just cleared. Only a time that never had a baby sends no `babyId` at all, as before babies. A first draft dropped the `null`; the review showed the queued create then kept the old baby, so the clear never reached the server. Undo carries the baby as this phone has it, and sends `null` when the family has babies: the delete it undoes may have replaced a queued clear in the outbox (the second review caught that one).

**A queued baby change is never dropped.** The outbox keeps one change per entry: a newer change replaces an older one. Change the baby offline, then the minutes, and the second change would replace the first without the baby. The store now carries a queued `babyId` into the change that replaces it.

**Baby changes go straight to the server.** Adding or changing a baby needs a connection, like "Who is using this phone?" does. The screen says so when there is none. After each call that worked, the list is read again and handed to the sync.

## 3. The steps, in order

### 3.1 The store

Old:

```ts
meta: { key: "lastRev"; value: number };
```

New:

```ts
meta: { key: "lastRev"; value: number } | { key: "babies"; value: Baby[] };
```

with `babies()` and `saveBabies()`. `LocalEntry` gains `babyId?: string | null`, and `fromServer` copies it. In `saveChange`, after the existing If-Match rule:

```ts
if (next.op === "put" && queued?.op === "put" &&
    queued.body.babyId !== undefined && next.body.babyId === undefined) {
  next = { ...next, body: { ...next.body, babyId: queued.body.babyId } };
}
```

### 3.2 The engine

`SyncState` gains `babies`. The cycle, old:

```ts
if (step === "done") step = await pullAll(s);
```

New:

```ts
if (step === "done") step = await pullBabies(s);
if (step === "done") step = await pullAll(s);
```

`update` works out the baby before and after:

```ts
const before = entry.babyId ?? null;
const babyId = body.babyId === undefined ? before : body.babyId;
```

A create (rev null) sends `babyId` when there is one or there was one (a clear sends `null`); an edit sends it only when `babyId !== before`. `restore` (Undo) carries the baby. `setBabies(list)` stores a list a baby call answered and starts a sync.

### 3.3 Rules (`babies/rules.ts`)

- `babyFor(entry, babies)`: the time's own baby. If it has none and the family shows exactly one baby, that one. Otherwise null ("No baby picked").
- `timesWithNoBaby(entries, babies)`: the times "Whose are the earlier times?" asks about. With one baby there are none.
- `freeIcons` and `suggestedLook`: the first free icon and the first unused color. The color list never starts with pink or blue.
- `canAddBaby`: false at 12 showing babies, or 40 in all with hidden ones counted (both server limits).
- `giveTimesTo` (in `api.ts`) reads each time again from the sync's current state and skips one that has a baby by now, so it never writes an old copy over a newer one.

### 3.4 Tests

The engine tests cover:
- babies read before times and kept offline;
- a 404 server;
- a new time carrying its baby;
- an edit sending the baby only when it changed;
- a baby change then a minutes change, offline;
- an edit before confirmation and an Undo carrying the baby;
- `setBabies`.

The review rounds added tests for clear, delete and Undo offline; a newer-set icon read into the state; clearing a baby before the server confirmed the time (offline and in flight), a time with no baby sending no `babyId`, a 404 dropping a kept list, an unreadable babies answer not stopping the times, and a sign-in that ended. `babies.test.ts` covers the rules, `giveTimesTo`, an older phone reading a newer icon set, and checks that no research event has a field for a baby.

## 4. Build it yourself, and run it

Runs in: a terminal, in the repo folder

```bash
pnpm build:shared
pnpm --filter @tummy/web test
pnpm lint
```

## 5. To take it back

Revert this pull request. The phone then ignores the babies list in `meta` (a key nothing reads) and sends no baby; the server keeps each time's baby, since a missing `babyId` means "leave it".

## 6. Left open, for part 4

- The screens: the profile button with the picked baby's icon, picking a baby on the timer and in Add a time, the log per baby, the baby on each time, hiding and deleting.
- The "Getting started" answers once per baby, with the week they were given, and the baby picked last, in `tummy-plan`. These live with the screens that ask them.
- Joining a family when this phone already has its own answers: "Is this one of these?" or "Add as new".
- The privacy page's phone lines and the line about hiding or deleting a baby.

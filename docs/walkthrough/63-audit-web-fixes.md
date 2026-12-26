# Audit fixes: late sign-in answers, a sign-in check that never gives up, a log that cannot open, and quiet failures

A read-only review of the web app (the "web correctness audit") listed bugs, each with a short throwaway test that showed it. This chapter fixes the ones the audit marked safe to fix in code with no decision needed. Each fix starts with a test that fails on the old code, then the change that makes it pass.

**Where this stands.** A branch for review. Five changes in the web app, new tests next to the code, three new lines in the string catalog. No new stored data, no new library, no server change. Checked with the unit tests (with axe), types, lint, the build, the size check and the browser tests in CI. Not checked on a real phone.

## 1. What was built

| Audit item | The bug | The fix | Where |
|---|---|---|---|
| M1 | The app asks the server "am I signed in?" (`GET /api/me`) at several moments. Answers were used in the order they arrived. A slow, older "no" could arrive after a newer "yes" and sign the phone out, deleting its copy of the log. | Every ask gets a number. Only the answer to the latest ask is used. | `apps/web/src/session.tsx` |
| M2 | The first ask on opening had no time limit. On a line that looks online but sends nothing back, the Log and the timer showed a spinner for minutes. | The ask gives up after 20 s (`REQUEST_TIMEOUT_MS`, the same limit every other request uses), which counts as "no signal". The no-signal path that already existed then runs. | `apps/web/src/session.tsx` |
| M5 | If the browser could not open the log's database (storage blocked, a full phone), the Log screen and Home's "Today" line said "Loading" for ever. | The sync engine says `storeFailed`. The Log and Change a time screens show the error they already had, with Try again. Home's Today line says the log could not open. | `apps/web/src/log/engine.ts`, `log/useLogSync.ts`, `pages/log/TodayCard.tsx`, `strings/en.ts` |
| L1 (part) | Deleting the phone's copy of the log can fail. Then Create a family kept its button spinning, Make an account never re-asked the server, and the session layer left an unhandled promise rejection. | The failure is caught, and the screen goes on. | `pages/account/CreateFamily.tsx`, `CreateAccount.tsx`, `session.tsx` |
| L2 | Delete and Undo on the Log did nothing when the save failed, and left an unhandled promise rejection. | Each says so in the Log's live region. Undo stays, so the person can try again. | `pages/log/LogPage.tsx`, `strings/en.ts` |
| L5 | The "Getting started" answers saved on the phone were never checked when read. An answer that is no longer a choice would crash Home on every open. | Each answer is checked against today's choice lists. A profile that does not match is dropped, and "Getting started" asks again. | `apps/web/src/plan/store.ts` |

## 2. Why this way

### M1: only the latest answer counts

Two requests sent one after the other can come back in either order. The fix is a counter, kept in a React `ref` so it changes at once and never causes a redraw. Each ask does `const ask = ++latestAsk.current`, and after the `await` it checks `ask === latestAsk.current`. If a newer ask has started, this answer is thrown away. One counter is shared by both places that ask (`refresh()` and the check after a sync 401), because both write the same state.

The "no signal" path has a second `await` (it looks for the phone's copy of the log), so the check runs again after it.

Two more places had to join in, found in review. A sign-out (`markSignedOut`) also bumps the counter: it is the newest word on the session, so a "Try again" answer that was already on its way cannot sign the phone back in. It also forgets any check of a sync 401 still on its way. And when `refresh()` replaces the check of a sync 401 and gets a 401 itself, it now does what that check would have done: it says the session ended and stops the recheck timer.

Later review rounds found more gaps, all with one cause. The code kept one fact, "a check is out", and used it to answer two questions: "should another check be sent?" and "is there a sync 401 that nobody has settled yet?". Those are different once an answer can be thrown away. Now each question has its own `ref`, in memory only:

- **`checking`: is a check out whose answer will be used?** A newer ask or a sign-out empties it at once. A check that ends empties it only if it is still that same check. Before, an old check could empty the place of a newer one (so a needless second ask was sent), or keep the place although its answer would be thrown away (so the next sync 401 was not checked at all).
- **`unsettled`: has a sync 401 come in, with no yes or no from the server since?** (A sign-out, or finding no copy of the log on the phone, settles it too.) While it is true, a 401 to any ask means "ended", and an ask that could not tell (an error, no signal) is asked again on the timer. Before, a "Try again" that replaced a check and got an error left nobody asking, so a session that had ended kept its copy of the log on the phone until the next tap or the next opening.

One gap was next door, in `log/local-data.ts`. Signing out forgets the sync engine at once but stops it one step later. A 401 that arrived in that one step started a check, whose "no" put "ended" in place of the reason the person chose. Now a 401 from an engine that is already forgotten is ignored. This one is very narrow: the test tries many moments and only one of them went wrong.

Throwing an answer away is safe because either the phone was just signed out (nothing is left to ask), or a newer ask is out. That ask always finishes (only because of M2: before it, an ask could hang for minutes), and if it cannot tell while a sync 401 is not settled, the timer asks again. An ask the person makes stops that timer first, so the timer can never cut a "Try again" short.

### M2: a time limit on the first ask

The check after a sync 401 already had a 20 s limit. Both places now share one small function, `askMe()`, which starts an `AbortController`, aborts it after `REQUEST_TIMEOUT_MS` and clears the timer when the answer comes. `apiCall` already turns a failed `fetch` (an abort included) into `"network"`, so the existing no-signal path runs with no other change.

### M5: say the log could not open

The engine already caught the failed open and tried again later. It never told the screens, so they waited for `ready`, which comes only from reading the copy. The engine's state now has `storeFailed`. It is set when an open fails and goes back to false once the copy is read, so a later try that works brings the log back. `useLogSync` folds it into the `failed` flag the screens already had for "the code could not load", so the Log and Change a time screens needed no change. This lives in memory only. It is not a stored field.

Home's Today card did not look at `failed` at all, so it got one new line in the string catalog.

### L1: a failed delete must not stop the screen

Before a new sign-in, the app deletes any copy of the log left on the phone. The server has already said yes by then. If the browser refuses the delete, the old code threw: Create a family never reached `setSubmitting(false)`, and Make an account never ran `refresh()`. `owner-shared.tsx` already handled this with `.catch(() => undefined)`, so the same pattern is used here. The next sign-in tries the delete again.

Sign in and owner sign-in have the same gap, but another open pull request changes those screens, so they are left for later (section 5).

### L2: say when Delete or Undo fails

`onClick={() => void remove(entry)}` drops any error. Each call is now wrapped in `try`/`catch`, and the catch writes a sentence into the `role="status"` paragraph the screen already has, so a screen reader hears it. On a failed Undo the Undo button stays.

### L5: check the saved answers

The lesson activities in the same file were already checked one field at a time (`readActivities`). The profile now gets the same treatment in `readProfile`: the age, born, going and topic answers must each be in their choice list (`ageChoices`, `bornChoices`, `goingChoices`, `topicChoices`). The web app has no zod schema for the profile and zod is not one of its libraries, so a hand check in the existing style is used rather than adding one. Dropping a bad profile loses nothing that matters: it is only the "Getting started" answers, and the person is asked again. Lesson progress is kept.

## 3. The steps, in order, old -> new

1. `session.order.test.tsx` (new). Three tests: a late older 401 after a newer 200 (M1); a `fetch` that never answers until it is aborted (M2, with fake `setTimeout`); a 401 on opening with `indexedDB.deleteDatabase` made to fail, listening for unhandled rejections (L1). Run on the old code: all three fail (status `signedOut` instead of `signedIn`; still `checking`; one unhandled rejection).
2. `session.tsx`. Old: `refresh()` called `apiCall("/api/me", meResponseSchema)` with no signal, and `void wipeLocalData()` twice. New: `askMe()` with the 20 s limit, the `latestAsk` counter in `refresh()` and `checkAfter401()`, and `.catch(() => undefined)` on both deletes. Run: all pass, and the older session tests still pass.
3. `log/engine.test.ts`. A new test with an `openStore` that refuses, then works. Run on the old code: fails (no `storeFailed`).
4. `strings/en.ts`. New `home.todayFailed`, `log.deleteFailed`, `log.putBackFailed`.
5. `pages/log/log-errors.test.tsx` (new). The Log screen and Home with a database that will not open (M5), and Delete and Undo after sync has stopped (L2). Run on the old code: all four fail.
6. `log/engine.ts`. Old: `SyncState` had no failure flag, and the failed open only scheduled a retry. New: `storeFailed`, set on a failed open and cleared by the next good read. `useLogSync.ts`: old `failed`, new `failed || state.storeFailed`. `TodayCard.tsx`: shows `todayFailed` when `failed`. `LogPage.tsx`: `try`/`catch` around `remove` and `restore`. `EntryDetail.test.tsx`: its two hand-made states gain `storeFailed: false` so they still type-check. Run: all pass.
7. `plan/store.test.ts`. Seven bad saved profiles and one good one. Run on the old code: the seven fail.
8. `plan/store.ts`. Old: `profile: parsed.profile ?? null`. New: `profile: readProfile(parsed.profile)`. Run: all pass, corrected-age tests unchanged.
9. `pages/account/create-wipe-fails.test.tsx` (new). Create a family and Make an account with a delete that fails. Run on the old code: both fail, with an unhandled rejection.
10. `CreateFamily.tsx`, `CreateAccount.tsx`. Old: `await wipeLocalData()` and `void wipeLocalData().then(refresh)`. New: `.catch(() => undefined)` before going on. Run: both pass.
11. Review fixes in `session.tsx`, with two more tests in `session.order.test.tsx`: an answer that arrives after a sign-out (old: the phone shows signed in again), and a 401 to `refresh()` while a sync-401 check is out (old: signed out with no "ended" reason and the timer left running). A second review round added two more: the same 401 when the replaced check answers first, and a 401 after a sign-out while a check is still out (it must keep the reason the person chose). All four fail on the code before the fix and pass after.
12. The two refs, with ten more tests in `session.order.test.tsx` and a browser test, `e2e/session-order.spec.ts`, that plays the first gap at 360, 390 and 1280 px with the server's answers held back by the test. The tests for each gap went in on their own commit first, and CI showed them failing (in the browser: 5 asks where there should be 4). `session.tsx`, old: `checking.current ??= (...).finally(() => { checking.current = null; })`, and `replacedCheck` noted inside `refresh()`. New: `const check = (...).finally(() => { if (checking.current === check) checking.current = null; })`, `checking.current = null` when `refresh()` sends its ask, `unsettled` in place of `replacedCheck`, and `askAgainLater()`, the old timer code in a function that both places call; `refresh()` stops a waiting timer when it sends its ask, and finding no copy on the phone clears `unsettled`. `log/local-data.ts`, old: a 401 always reached the session layer. New: `if (running !== starting) return;` first.

## 4. Build it yourself, and run it

To find a bug like M1 yourself, look for an `await` on a network call whose answer then sets state, in a function that can run more than once. Ask what happens if two calls overlap and the first one answers last.

To test it, write a fake `fetch` that holds the first answer in a promise you resolve by hand. Ask a second time, let it answer, then resolve the first and check that nothing changed.

Run in a terminal in the repo folder:

```
pnpm install --frozen-lockfile
pnpm build:shared
cd apps/web
npx vitest run src/session.order.test.tsx src/pages/log/log-errors.test.tsx src/log/engine.test.ts src/plan/store.test.ts src/pages/account/create-wipe-fails.test.tsx
npx vitest run --maxWorkers=2
cd ../..
pnpm typecheck
pnpm lint
pnpm --filter @tummy/web build
pnpm check:size
```

## 5. Left for a decision or for later

- **Sign in and owner sign-in (L1).** `SignIn.tsx` and `OwnerSignIn.tsx` have the same unguarded delete as Create a family. Another open pull request changes those screens, so the same one-line fix waits until it is merged.
- **Items the audit says need Devin's call:** signing in while already signed in (H1), sync that dies after another tab deletes the database (M3), one failing change blocking every later one (M4), who an offline entry is tagged with (M6), the timer's wall clock and limits (L3, L4), and the plan answers kept after a session ends (L9).
- **A replaced `refresh()` returns early.** If the app was opened with no signal and no copy, and the person leaves the app and comes back in the moment that Sign in is asking the server, the newer ask replaces that one. Sign in then opens the Log a moment too soon and lands on Welcome, though the sign-in worked. Very narrow, nothing is lost; found by reading, not seen happen.
- **Not tried on a real phone or in Safari.** The browser tests run in Chromium only.

## Credits

No new libraries or assets.

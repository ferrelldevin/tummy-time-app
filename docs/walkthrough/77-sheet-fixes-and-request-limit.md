# Baby profiles, part 4 follow-up: fixes from the picture review, and why two browser tests failed

The first pictures of the baby screens showed five things to fix: an empty week chart for a baby with no times, a Delete box whose loud button was the one that deletes, an empty line on the Log, a baby name that sat a little off the time, and a Delete button under every time. The same pull request also had two browser tests that failed in two runs and passed in two others. This chapter covers both: the screen fixes, and how the cause of the failures was found and fixed in the test setup instead of re-running until green.

**Where this stands.** On draft pull request 164. Checked with the web and API unit tests, types, lint, formatting and the browser tests. Not tried on a real phone.

## 1. What was built

| Item | Where |
|---|---|
| No week chart until the picked baby has a time (two or more babies) | `apps/web/src/pages/log/TodayCard.tsx` |
| A soft red button variant, and a dialog that asks before a delete: Keep (filled) and Delete (soft red) side by side | `components/Button.tsx`, `components/Dialog.tsx`, `styles.css` |
| The Delete-a-baby box rises from the bottom, like "Who is this for?" | `pages/babies/YourBabies.tsx` |
| No empty line above Start tummy time: the sync line sits beside Add a time, and the delete message takes no room until someone deletes | `pages/log/LogPage.tsx`, `styles.css` |
| Log rows: the baby and "By Sam" centered on the time; Delete moved to the time's own screen, with Undo back on the Log | `pages/log/LogPage.tsx`, `pages/caregivers/WhoIsLogging.tsx`, `pages/log/EditTime.tsx`, `log/deleted-handoff.ts`, `log/return-to-log.ts` |
| A test-only general request limit, and a warning in the log for every refused request | `apps/api/src/env.ts`, `http/security.ts`, `server.ts`, `apps/web/playwright.config.ts` |
| Tests | `babies-screens.test.tsx`, `log.test.tsx`, `apps/api/test/env.test.ts`, `logging.test.ts`, and the browser tests that used the old Delete |

## 2. Why this way

**The easy choice is the filled one.** In a box that asks "Delete Fox?", most taps should be "Keep". So Keep is the filled button and comes first, and takes focus when the box opens. Delete for good is soft red: red words on a pale red tint with a red edge. It reads as red without pulling the eye. The two sit side by side and the same width, and stack only when the words no longer fit (200% text).

**Delete lives on the time's own screen.** A button under every time made the list twice as long. Tapping a time already opened its screen, with "Change this time". Delete now sits there too. After a delete the app goes back to the Log, says which time was deleted, and puts focus on Undo. Undo still has no time limit. Opened from the Log, the time's screen goes back one step, so the Log comes back with the same "Show times for" choice (it now lives in the address, `?show=`), and Back never opens a time that is gone. The deleted time goes to the Log in the page's memory, never in the browser history: a copy of a family's time must not stay behind after sign-out wipes the phone's copy.

**A live region must stay in the page, but need not hold an empty line.** Screen readers only announce changes to a live region that was already there, so the Log's sync line ("Saved on this phone") and its "Deleted" line cannot be added and removed. The sync line moved into the row beside Add a time, as on the Timer, where its words come and go without moving the buttons. The "Deleted" line takes no room until the person deletes a time; it only changes when they act, so nothing jumps under a finger.

**Centered, not on the baseline.** The row used `align-items: baseline`. A baby's picture has no text baseline, so the flex row lined it up by its bottom edge, and the baby and "By Sam" sat higher than the time. The row now centers its parts.

### Why two browser tests failed, and how that was shown

The two tests failed at the same point in two runs: a sign-up that never reached "Who is using this phone?", and a Log that never showed its time after a reload. Both passed on a re-run. A re-run proves nothing, so the cause had to be shown.

The API runs every route behind a general limit: 300 requests a minute from one network address. In the browser tests, two browsers reach the API at the same time from 127.0.0.1, so the whole suite shares the budget of one phone. In the browser tests the API also ran with its log turned off, so a refused request (429) left no trace.

One diagnostic run logged every request (method, path, status and time; never an address or a body). Counted the way the limiter counts (a window that starts at the first request and lasts a minute), the first minute held 299 requests. That run passed by one request. The failed runs had both failures in the last seconds of that first minute. This pull request makes every signed-in screen read the babies, so the suite sends more requests than before, and some runs crossed the line.

The fix gives the test API its own budget, the same way the sign-up limit already does. Production keeps 300 a minute: the API refuses to start with the setting unless `NODE_ENV` is `test`. The browser tests now also run the API at "warn" and show its output, and the API logs a warning for every refused request, with the route and never the address. A future 429 shows in the job log instead of looking like a screen that never loaded. It logs at most one line per route per minute, so a flood of refused requests on a real server cannot fill the log.

## 3. The steps, in order

### 3.1 No empty chart for a baby with no times

Old (`TodayCard.tsx`):

```tsx
const pickedDays = babies.picked
  ? lastSevenDays(timesFor(state.entries, state.babies, babies.picked.id), now)
  : null;
…
{pickedDays && state.entries.length > 0 ? (
```

New:

```tsx
const pickedTimes = babies.picked ? timesFor(state.entries, state.babies, babies.picked.id) : [];
const pickedDays =
  babies.picked && pickedTimes.length > 0 ? lastSevenDays(pickedTimes, now) : null;
…
{pickedDays ? (
```

The one-baby branch now asks the same question of that baby's own times (`times.length > 0`), not of every time on the phone.

### 3.2 A dialog that asks before a delete

Old (`YourBabies.tsx`): the Delete button sat in the dialog's body, and the dialog's own close button ("Keep") sat under it, on the right.

New: the dialog takes a `confirm` and draws both buttons in its action row.

```tsx
<Dialog
  title="Delete Fox?"
  closeLabel="Keep"
  variant="sheet"
  confirm={{ label: "Delete for good", busy, onConfirm: () => … }}
>
```

In `Dialog.tsx`, with a `confirm` the close button becomes `variant="primary"` and the confirm button is `variant="danger"`, in a row with `.dialog__actions--pair` (both buttons `flex: 1 1 8rem`).

### 3.3 No empty line above Start tummy time

Old (`LogPage.tsx`): `<SyncStatusLine state={state} />` sat right under the title, keeping one empty line.

New: `<SyncStatusLine state={state} inline />` sits inside `.log-more`, after Add a time. And in `styles.css`:

```css
.page > .log-notice:not(:has(button)):has(> p:empty) {
  min-height: 0;
  margin-top: 0;
}
```

### 3.4 Delete on the time's own screen

Old (`LogPage.tsx`): each row ended with `<Button variant="secondary">Delete <span class="visually-hidden">…</span></Button>`, and focus went back to that button after Undo.

New: the row is the time's link and one line under it:

```tsx
<p className="log-entry__text">
  <Link to={`/log/entries/${entry.id}`} id={entryLinkId(entry.id)}>…</Link>
</p>
<p className="log-entry__meta">{baby}<span className="log-entry__by">By Sam</span></p>
```

The time's screen (`WhoIsLogging.tsx`, `EntryDetail`) gains "Delete this time". It calls `sync.remove(id)`, hands the deleted time over with `handOverDeleted(removed)` (`log/deleted-handoff.ts`, memory only, cleared at sign-out), then goes back. The row link passes `state={{ from: "/log?show=…", direct: true }}` (`log/return-to-log.ts`, which accepts only a log address). With `direct`, the Log is one Back away, so the screen calls `navigate(-1)`. Opened any other way, it replaces itself with `from`, or with `/log`. Change a time, opened from the time's screen, goes back one step on Save and on Cancel instead of opening the time's screen again, so the history never holds a second copy of it (one that Back would open as "not found" after a Delete). The "Saved your change." message reaches the time's screen the same way as the deleted time reaches the Log: `handOverSaved(id)` and `takeSaved(id)`, in memory. Until the Log appears, the screen keeps showing the time it is deleting, so "not found" never flashes. If this phone cannot save the delete, the screen says so and the time stays. The Log calls `takeDeleted()` once as it appears (a hand-over older than ten seconds is dropped) and sets the Undo and the message. After Undo, focus goes to the time's link, or to the heading if the time belongs to a baby not shown. If Undo cannot be saved, the Log says so and keeps Undo.

### 3.5 The test-only request limit

New (`http/security.ts`):

```ts
export function globalRateLimit(env, nodeEnv): RateLimitOptions {
  if (env.API_RATE_LIMIT_MAX === undefined) return DEFAULT_RATE_LIMIT;
  if (nodeEnv !== "test") throw new EnvError("The API cannot start because API_RATE_LIMIT_MAX is set. …");
  return { ...DEFAULT_RATE_LIMIT, max: env.API_RATE_LIMIT_MAX };
}
```

`server.ts` passes it to `buildApp({ rateLimit })`. The rate limiter gets an `onExceeded` hook that writes `rate limit reached` with the route.

Old (`playwright.config.ts`): `LOG_LEVEL: "silent"`.

New: `LOG_LEVEL: "warn"`, `API_RATE_LIMIT_MAX: "3000"`, and `stdout: "pipe"` on the API's web server, so its warnings reach the job log.

## 4. Build it yourself

1. Find a flaky test's cause before you touch it. Write down what each failure was waiting for, and when in the run it happened.
2. If a shared resource could be the cause (a limit, a port, a database row), make it visible: log it for one run, then count.
3. Fix the cause where it lives. Here that was the test setup, which gave a whole suite one phone's budget. Never loosen the real limit, and make the test-only setting impossible to use on a real server.
4. Leave a trace for next time: a warning line costs nothing until something goes wrong.

## 5. Run it

```bash
pnpm build:shared
pnpm --filter @tummy/api test -- test/env.test.ts test/logging.test.ts
cd apps/web && npx vitest run src/babies src/pages/log
```

The browser tests run in CI ("End to end and accessibility"). Locally they need a Chromium (see `playwright.config.ts`).

Written with AI assistance and reviewed by Devin Ferrell.

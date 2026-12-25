# Asking for the update before the tapped move

When a new version of the app waits on the phone and the person taps a link to another screen at a safe moment, the app now asks the browser to switch to the new version first, and only then moves to the tapped screen, which opens fresh in the new version. Before, it moved first and asked second, and sometimes the browser put the switch off for minutes while the notice said "Updating...".

**Where this stands.** A proposed fix for issue 137, written up in ADR 0025 (status Proposed) for Devin to decide. No new words, stored fields or server code. Checked with unit tests (they fail on `main` and pass here), the flaky browser test 120 times without a failure (it failed 5 times in 60 on `main`), the whole update browser test file, the full phone browser suite, lint, types, build and the size check.

## 1. What was built

| Change | Where |
|---|---|
| A click listener that hears a plain tap on an in-app link before the router does, can hold it, and can let it go later | `apps/web/src/update/tap.ts` (new) |
| The updater's new `tapped(target, go)`: hold the tap, post `SKIP_WAITING`, and on `controllerchange` check once more, make the move and reload | `apps/web/src/update/updater.ts` |
| Limits so "Updating..." never stays for good: 1.5 s for a held tap (`TAP_HOLD_MS`), 10 s for any other switch (`SWITCH_WAIT_MS`) | `apps/web/src/update/updater.ts` |
| The listener is started with the updater; `safetyNow(screen)` answers the step-by-step rule for the screen being moved to | `apps/web/src/update/updates.ts` |
| A comment on what the screen-change safe moment still covers | `apps/web/src/components/AppShell.tsx` |
| Tests | `apps/web/src/update/updater.test.ts`, `apps/web/src/update/tap.test.ts` (new), `apps/web/src/update/tap-router.test.tsx` (new, a real React Router `Link`), `apps/web/src/update/UpdateNotice.test.tsx` (stand-in updated) |
| AppShell hands the router's `navigate` to the updater, for a held tap whose link is gone | `apps/web/src/components/AppShell.tsx`, `setRouterMove` in `apps/web/src/update/updates.ts` |
| The decision record and the risk row | `docs/adr/0025-switch-before-the-tapped-move.md`, `docs/threat-model.md` row 17 |

## 2. Why this way

### How an update reaches a phone (the short version)

The app is a PWA. A *service worker* sits between the page and the network and keeps the app's files on the phone, so it opens with no signal. When a new version is deployed, the browser downloads a new worker beside the old one. The new worker then *waits*: the open page still runs the old files. Switching means two things: the new worker takes charge (we post it the message `SKIP_WAITING`, and it calls `skipWaiting()`), and the page reloads so it runs the new files. The browser fires `controllerchange` on the page when the new worker is in charge. Chapter 7 (Block 7, [Offline and install](07-offline-and-install.md)) built this; `updater.ts` decides *when*, only at safe moments, never under a running timer.

### The root cause

One safe moment is a change of screen. The old order was:

1. The person taps "See your log". The router changes the address to `/log` and draws the Log screen.
2. `AppShell` notices the new screen and calls `screenChanged()`. The updater posts `SKIP_WAITING`.
3. The browser stops the old worker to swap in the new one.

But step 1 already sent requests, and they were still in flight at step 3. The browser fetches the page's icon (`/icons/icon.svg`) every time the address changes, and the Log screen asks the server for the family's caregivers. Traces taken on one clock showed these requests within about 20 ms of `SKIP_WAITING`. When a request reaches the old worker while Chromium is stopping it, Chromium starts the old worker again to answer it, and leaves the new one waiting. Asking again does nothing. In the tests the switch came about 300 s later. That was the flaky test: it was a real bug, not a slow test.

### Why not the other fixes

- **Wait longer in the test.** It would hide the bug. A caregiver would still see "Updating..." that does not finish.
- **Do not draw the new screen.** This was tried first. It removes the screen's request, but the icon fetch comes from the browser when the address changes, so 6 of 60 runs still failed.
- **An icon written into the page as a `data:` address.** No icon fetch, but our content security policy only allows images from our own server; it would need widening, and any other request at that moment could still collide.

So the fix changes the order: ask for the switch *before* the address changes. Until the address changes, the move sends nothing.

### Why a document click listener in the capture phase

React Router's `Link` is a real `<a>`. Its click handler calls `preventDefault()` and moves with the router, but only if the click's default is not already stopped. DOM events travel from the document down to the link (*capture*) and back up (*bubble*); React listens at its root, in the bubble phase. A listener on the document in the capture phase therefore runs first, and can stop the default so the router does not move. One listener covers every link (the bottom bar's `NavLink` too) with no change to any screen.

### Why the move is replayed instead of opening the address

Some links carry *router state* the next screen reads, for example `state={{ from: "/log" }}` into the short start for a new caregiver. `location.assign("/new-caregiver/basics")` would lose it. So when the switch has happened, the same link is clicked again, the listener lets that click through, and the router moves exactly as the link says, with its state. Then the page reloads. A reload keeps the address and the history entry's state, so the tapped screen opens fresh in the new version, with its state.

One catch: React Router runs a link's own `onClick` before it checks whether the default was stopped. The install card's "How to add it" link closes the card in its `onClick`, so during the hold the link leaves the page and cannot be clicked again. Then the move is made with the router's `navigate`, which `AppShell` hands to the updater (`setRouterMove`), to the same address (that link carries no state). It must never be a full page load (`location.assign`): when a save started during the hold, or the hold gave up, a load would skip the last safety check; and in Chromium `location.assign()` followed at once by `location.reload()` stays on the old address, so the tap would be lost.

### Why 1.5 s, and the other limit

A switch normally comes within tens of milliseconds. When Chromium puts it off, it is off for half a minute or more, so holding a tap longer than about a second and a half only makes the tap feel broken. After 1.5 s the move goes ahead normally and "Updating..." goes away. Every other switch ("Update now", start, return to the front) gives up after 10 s. Either way, a switch that comes later is handled like a switch in another tab: the page waits for its own next safe moment, never a reload at an unsafe one.

## 3. The steps, in order, old -> new

1. **Tests first.** In `updater.test.ts`, a helper `newVersionThatWaitsToSwitch()` makes a new worker that records `SKIP_WAITING` but takes charge only when the test calls `letItSwitch()`, like a real browser. Then tests for: the tap held and the switch asked for before the move; the move then the reload, in that order, after `controllerchange`; the 1.5 s give-up (move, no reload, "Updating..." cleared, no second ask); a late switch after giving up never reloading by itself; the last check failing (a save started) so the move goes ahead with no reload; no hold under a running timer, a save, typed text or sendable changes, or into a lesson or the crying coach; nothing waiting; a page already old; a second tap during the hold; and "Updating..." clearing after 10 s for "Update now" and safe moments. The fake `safety(screen)` answers the step-by-step rule for the given screen, as the real one does. Run on `main`'s `updater.ts`: 15 of 39 fail.
2. **The updater.** `askedBy` gains `"tap"`; new state `heldTap`, `switchWait`, `putOff` (the waiting worker whose switch the browser put off) and `reloading`.
   - old: `apply()` posts `SKIP_WAITING` directly -> new: `askToSwitch(waiting, ms)` sets the give-up timer first, then posts. The timer clears "Updating...", remembers `putOff`, sets `askedBy` back to `null`, and lets a held tap go.
   - old: `onControllerChange()` reloads if someone asked -> new: it stops the give-up timer, and for a held tap calls `finishTap()`: if `canUpdateNow(safety(target))`, make the move, then reload; if not, make the move only.
   - new: `tapped(target, go)`. Not held when reloading, nothing waits, a switch is under way, the rule says no for the target screen, or the waiting worker is `putOff`. If the page is already old, finish the tap at once. Otherwise hold it and `askToSwitch(waiting, TAP_HOLD_MS)`.
   - old: `atSafeMoment()` asks whenever the rule says yes -> new: not while reloading, and not again for a `putOff` worker.
3. **`safetyNow(screen?)`** in `updates.ts`: old: the step-by-step rule always reads the address bar -> new: given a screen, it reads that one. A held tap is decided before the address changes, so it must ask about the screen being moved to, exactly as a change of screen did.
4. **`tap.ts`.** `inAppTap(event, here)` answers the target path for a plain tap on an in-app link, or `null` (other buttons, modifier keys, `target="_blank"`, `download`, another site, the same screen). `watchTaps(doc, here, hold, move)` adds the capture listener; when `hold` says yes it calls `preventDefault()`. Its `go()` clicks the same link again with a flag set so that click passes, or, if the link has left the screen, calls `move(target)`: the router's `navigate`, never a full page load. Tests in `tap.test.ts` use plain DOM links and a stand-in for the router's handler. `tap-router.test.tsx` renders a real `BrowserRouter` and `Link`, with the real updater: a held tap does not move; after the switch the address and the link's state are right at the reload; and a link whose `onClick` removes it moves with the router in all three cases (safe at the switch: move then reload; a save started: move, no reload; the hold gave up: move, no reload). With the old full-load fallback those three fail.
5. **Wiring.** `startUpdates()` calls `watchTaps(document, () => window.location, created.tapped, move)`, where `move` uses the `navigate` that `AppShell` registers with `setRouterMove` (and removes when it unmounts). A stopped updater holds no tap. The demo build's `startDemoUpdates()` is untouched: it has no service worker and its own version check.
6. **Docs.** ADR 0025, threat model row 17, this chapter.

## 4. Build it yourself, and run it

Runs in: a terminal (Git Bash, macOS or Linux), at the repo root

```bash
pnpm install --frozen-lockfile
pnpm build:shared
cd apps/web && npx vitest run src/update/
cd ../.. && pnpm --filter @tummy/web typecheck && pnpm --filter @tummy/web build && pnpm check:size
```

The browser test needs PostgreSQL with the two users made (`docs/runbook.md`), a filled-in `.env` and Playwright's Chromium:

Runs in: a terminal, at the repo root

```bash
set -a; . ./.env; set +a
cd apps/web
npx playwright test e2e/update.spec.ts --project=phone -g "never under" --repeat-each=12 --workers=6
npx playwright test e2e/update.spec.ts --project=phone
```

Keep each run to 12 repeats or fewer: each repeat makes a new family, and the API allows 20 new families per network per hour, so a longer run fails at sign-up with "Too many tries from this network", which says nothing about updates. Run the batch several times instead.

To see the fault the old way: check out `main`'s `apps/web/src` and run the first command a few times. About one run in twelve fails at "See your log" waiting for the new version.

## Credits

No new library, asset or source. The behaviour of `skipWaiting()`, `controllerchange` and capture-phase listeners is from the Service Worker and DOM standards (w3.org/TR/service-workers, dom.spec.whatwg.org).

Written with AI assistance. Waiting for review by Devin Ferrell.

# 0025: Ask for the update switch before a tapped move

Status: Proposed (Devin decides when the pull request for issue 137 is merged).

## Context
- A waiting new version is applied by itself at a safe moment (threat model #17, `apps/web/src/update/updater.ts`). One safe moment is a change of screen: after the route changed, `AppShell` calls `screenChanged()`, the updater posts `SKIP_WAITING` to the waiting service worker, waits for `controllerchange`, and reloads.
- The browser test "by itself: never under a running timer..." (`e2e/update.spec.ts`) failed about 1 to 2 times in 12. The cause is a real bug, proven with worker-state and request traces on one clock (issue 137):
  - After `SKIP_WAITING`, Chromium stops the old worker to swap it. A request from the page that reaches the old worker during that stop makes Chromium start the old worker again, and the new one stays `installed`. A second `SKIP_WAITING` does nothing.
  - The requests that collide come from the screen change itself: the browser's icon fetch (`/icons/icon.svg`, sent on every in-app address change) and the new screen's data (`GET /api/caregivers` on the Log screen), within about 20 ms of the safe moment.
  - The switch then comes much later (about 300 s in tests with DevTools attached; likely when the old worker goes idle in normal use, not measured). Meanwhile the notice says "Updating..." and nothing happens, and the late switch can land at a moment that is not safe. The final safety check still prevents data loss.

## Options considered
- **Make the test wait longer.** Rejected. It would pass by waiting out Chromium's delay and hide a bug a caregiver can see ("Updating..." that never finishes).
- **Do not draw the new screen when the move will switch.** Tried. It removes the screen's own data request, and a unit test for it failed on main and passed with it. But the icon fetch is sent by the browser when the address changes, not by the screen, so it still collided: 6 of 60 browser runs still failed.
- **Make the icon a `data:` address, so no icon fetch is sent.** Not taken. The content security policy allows images from our own server only (`img-src 'self'`); a `data:` icon needs `img-src data:` too, which widens what any injected markup could show. It would also fix only one of the two colliding requests, and any other request at that moment (a sync send, a later screen's data) could collide the same way.
- **Ask for the switch before the tapped move.** Chosen. If the address has not changed yet, nothing the move sends can reach the old worker during the swap.

## Decision
- A capture-phase click listener on the document (`apps/web/src/update/tap.ts`) hears a plain tap on a link to another screen of this app: left button, no Ctrl, Cmd, Shift or Alt, no `target` other than `_self`, no `download`, same origin, and not the screen already on show. It runs before React's handler.
- It asks the updater (`tapped(target, go)`). The updater holds the tap only when it would switch now: a new version waits, `canUpdateNow()` says yes for the screen the person is moving to (the same rule as a change of screen, so never under a running timer), and no switch is under way. The listener then stops the click's default; React Router's `Link` and `NavLink` do not move when the default is already stopped.
- The updater posts `SKIP_WAITING` and shows "Updating...". When `controllerchange` comes, it checks once more (`canUpdateNow()` for the target). If still safe, it lets the move go (the same link is clicked again and let through, so the router moves exactly as the link says, with anything the link carries), then reloads: the tapped screen opens fresh in the new version. If not safe any more, the move goes ahead with no reload, and the page waits for its next safe moment.
- If the page is already old (another tab switched), the tap moves and reloads at once, with no hold.
- The hold is bounded: `TAP_HOLD_MS` = 1.5 s. A switch normally comes within tens of milliseconds; when Chromium puts it off, it is off for half a minute or more, so a longer hold only makes the tap feel broken. After 1.5 s the move goes ahead normally and "Updating..." goes away.
- "Updating..." never stays for good on any path: a switch asked for by "Update now" or by a safe moment gives up after `SWITCH_WAIT_MS` (10 s).
- A switch that comes after the updater gave up is treated like one from another tab: no reload then, only at the page's next safe moment. Safe moments and taps do not ask that waiting worker again (the browser already has the request); "Update now" still can.
- Unchanged: the safe moments at start and on return to the front, "Update now", a running timer always holding the update, the final check before a reload, and `screenChanged()` for moves made from code (such as after a save) and for taps that are not held.

## Why the move is replayed, not `location.assign(target)`
Some links carry router state that the next screen reads (for example `{ from: "/log" }` into the short start for a new caregiver, ADR 0015). `location.assign` would drop it. Clicking the same link again lets the router push the address with its state, and a reload keeps the history entry's state.

The link can be gone by then. React Router runs a link's own `onClick` before it looks at whether the default was stopped, so a held tap still runs it, and the install card's "How to add it" link (`onClick={onClose}`) closes the card and takes the link away during the hold. Then the move is made with the router's `navigate` (AppShell hands it to the updater), to the same address without the link's state. It is never a full page load: a load there would skip the last safety check when a save started during the hold or the hold gave up, and in Chromium a `location.assign()` followed at once by `location.reload()` stays on the old address, so the tap would be lost. Each of these paths has a test with a real React Router `Link` (`src/update/tap-router.test.tsx`).

## Consequences
- A tap that switches waits for the switch, usually tens of milliseconds and at most 1.5 s, before the screen changes. "Updating..." shows on the notice meanwhile.
- If the browser still puts a switch off (a request from something other than the move, such as a sync send started on its own), the tap waits 1.5 s once and then moves; the update then comes at a later safe moment, as after a switch in another tab.
- The demo build is not affected. It has no service worker; its version check (`demo-version.ts`) has its own path and does not use this code.
- Threat model #17 records the changed timing.

## Reopen if
- A tapped switch still stalls in the browser tests, or a real phone shows "Updating..." with no switch.
- Browsers change when they hand a page's requests to a worker being replaced.
- A screen starts to rely on a tapped link's click handler running only once. A held tap runs the link's own `onClick` at once (React Router runs it even when the default is stopped) and the replayed click runs it a second time.
- More links close what holds them in their own `onClick`, or such a link needs its router state: when the link is gone, the move is made without its state.

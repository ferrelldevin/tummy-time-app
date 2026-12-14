# The crying coach from a running timer

The build plan (Block 13) says the "Baby crying? Try this" coach is reachable "from home and from a running timer". It was only on Home. A caregiver whose baby starts crying mid-session had to leave the timer, find Home, and had no clear way back. The clinician review pack already said the coach was "Shown from Home and from a running timer", so the app did not match what the clinician would read. This chapter closes that gap. Read chapter 06 (log and sync) and chapter 12 first.

**Where this stands.** Unit tests with axe (957 in the web app), lint, types, build and size check. Browser tests run in CI. Not yet tried on a real phone.

## 1. What was built

| Change | Where |
|---|---|
| While the timer runs, a "Baby crying? Try this" link under the Start/Stop control, signed in or not | `pages/log/StartTummyTime.tsx` (`CoachLink`) |
| In the coach, while a timer runs, a "Back to the timer" link | `pages/BabyCrying.tsx` |
| The coach's last step says "Back to the timer" instead of "Start the timer" when one is already running | `pages/BabyCrying.tsx` |
| The screen-on lock follows the timer, not the timer screen | `log/useScreenWakeLock.ts` (`KeepScreenOnWhileTiming`), `App.tsx` |
| One new label in the string catalog, and in the clinician review pack | `strings/en.ts` (`babyCrying.backToTimer`), `content/review-pack.ts` |

## 2. Why this way

**No new medical words.** The link on the timer uses the coach's own title, the same words as Home's card. The only new text is a navigation label, "Back to the timer". It still goes into the review pack, because the pack lists every line the coach shows.

**The timer already survives leaving the screen.** `log/timer.ts` keeps the start time in a module, not in a screen, so it keeps counting while the coach is open. Nothing about the timer changed. The coach reads it with `useSyncExternalStore(timer.subscribe, timer.isRunning)`, so the links appear and go the moment the timer starts or stops.

**The screen stays on wherever the timer runs.** The review of this change found that the screen-on lock (chapter 19) lived in the timer screen, so opening the coach let the phone dim mid-session; the breathing step alone takes about half a minute. The lock now follows the timer: `KeepScreenOnWhileTiming` in `log/useScreenWakeLock.ts` is mounted once in `App.tsx` and holds the lock while `timer.isRunning()` is true, on any screen.

**Only while it runs.** Before Start, the timer screen stays as calm as it was. The link appears with the running clock, which is when crying happens.

**One way back at a time.** On the coach's last step ("Nice work") the step's own button already leads back, so the standing link steps aside there. Two links with the same words on one screen is clutter.

## 3. Steps in order

1. Tests first, all failing: the timer screen shows the coach link only while running and keeps timing through a visit to the coach (signed in and out); the coach shows "Back to the timer" only with a timer running; its last step's link changes; the review pack holds the new label.
2. The label in `strings/en.ts`, then the review pack line.
3. `CoachLink` in `StartTummyTime.tsx`, under `TimerFace` on both the signed-in and signed-out screens.
4. In `BabyCrying.tsx`, read whether the timer runs; show the link; switch the last step's label.
5. One test hung: axe waits on real timers, so in that test it runs before the breathing steps are sped up with fake timers.
6. Review fix: a failing test showed the screen-on lock let go when the coach opened; the lock moved to `KeepScreenOnWhileTiming`, mounted once in `App.tsx`. Another test pins the way back on the coach's "It is OK to stop" step.

## 4. Build it yourself

Add a store-backed flag to a screen with `useSyncExternalStore(store.subscribe, store.getSnapshot)`. The snapshot must return the same value when nothing changed (here a boolean), or React redraws forever.

## 5. Run it

```
pnpm install
pnpm --filter @tummy/web dev
```

Open the app, tap Start tummy time, then Start. Tap "Baby crying? Try this". The coach opens; tap "Back to the timer" and the clock is still running.

## 6. What is not done

- Not seen on a real phone or with a screen reader.
- The coach's words are still drafts for the clinician.

Written with AI assistance. Waiting for review by Devin Ferrell.

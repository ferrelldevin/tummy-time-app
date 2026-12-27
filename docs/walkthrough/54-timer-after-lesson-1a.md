# The timer opens after the first lesson

The tummy time timer now waits until the family finishes Lesson 1a, "What Is Tummy Time?". Before that, every way into the timer shows a calm card that says the timer opens after that lesson, with one button to the lesson. The crying coach and "When to call" never wait.

**Where this stands.** Branch for review. One behavior; no new stored data, no server change. Checked with the app's unit tests (with axe), lint, types, the build and the size check. The browser tests that time a tummy time were updated to finish Lesson 1a first, but were not run here; they run in CI.

## 1. What was built

| Change | Where |
|---|---|
| The rule: the timer is open once `what-counts-as-tummy-time` is in the phone's list of done lessons, or while a timer is running | `apps/web/src/plan/timer-lock.ts` |
| The locked card, and the gate that shows it in place of the timer | `apps/web/src/pages/TimerLocked.tsx` |
| The gate wraps the timer's route, signed in or out | `apps/web/src/App.tsx` |
| Home: the Start tile becomes "Timer opens after the first lesson", going to the lesson; Today's play button waits | `apps/web/src/pages/Home.tsx` |
| The crying coach's last link offers the first lesson while the timer is closed | `apps/web/src/pages/BabyCrying.tsx` |
| The new words | `apps/web/src/strings/en.ts` (`timerLock`) |
| Tests for locked, unlocked and the coach | `apps/web/src/pages/timer-lock.test.tsx` |
| Existing tests that time a tummy time now finish Lesson 1a in their setup | `log.test.tsx`, `home-order.test.tsx`, `App.test.tsx`, `InstallPrompt.test.tsx`, and the browser tests listed in step 7 |
| The decision record | `docs/adr/0024-timer-opens-after-the-first-lesson.md` |

## 2. Why this way

### The decision

The client suggested that a family learn what tummy time is before timing it. The project lead decided to follow that. Lesson 1a opens with the safety basics (baby awake, always watched, on a firm, flat surface) and how tummy time differs from sleep, so it is the right lesson to come first.

### One gate, not five changes

Five places lead to the timer: Home's tile, Today's play button, the Timer tab, the log's Start button and the crying coach's "Start the timer". They all go to the same address, `/start-tummy-time`. So the lock sits on that address: `TimerGate` shows the locked card until the lesson is done. Any way in added later is covered too. The Timer tab stays where it is, so the bar keeps the same five tabs.

Home is the exception, because a big filled tile that opens a closed screen would feel like a dead end. There, the tile itself says "Timer opens after the first lesson" and goes straight to the lesson. Today's play button, which only repeats the tile, is not drawn until the timer opens.

### Reuse what is already stored

The phone already keeps which lessons are done (`tummy-plan` in localStorage, listed in `docs/data-map.md`); lesson order reads the same list. The rule reads it too, so nothing new is stored and the data map does not change. Because the list is a store the screens subscribe to, the timer opens the moment the lesson is marked done, with no reload.

### Things that never lock

- The crying coach and "When to call": help must never wait for a lesson.
- A timer already running: if the list changes while someone is timing, the time stays in reach.
- A timer screen already showing: `TimerGate` remembers that it showed the timer, and keeps showing it until the person leaves the screen. An independent review found why: with "Start over on this phone" (or a sign-out in another tab) during a timing, pressing Stop ended the timer and, in the same moment, swapped the screen for the locked card. The result ("That was 5 minutes...") was never seen, focus fell off the page with the button, and a failed save was lost without a word. The fix is at the cause, in the gate, and a test does exactly that: Start, clear progress, Stop, then checks the words and focus.

### The crying coach's last link

The coach is never locked, but its happy end used to offer "Start the timer". Before the first lesson that would lead to the locked card, so there it offers "Start the first lesson" instead, going to that lesson. After the lesson it offers the timer as before.
- Adding a time by hand (`/log/add`): left as it was; whether it should wait too is an open question.

### Words

All new words are in the string catalog, at a 6th to 8th grade level and calm: "First, a short lesson", 'Finish the lesson "What Is Tummy Time?" to open the timer.', "Start the first lesson" (the same words on the lock card's button and on the coach's link), and on Home "Timer opens after the first lesson". The Home tile names the lesson in plain words, not by its number: a tired caregiver will not know what "1a" means. Nothing medical is said. A test reads the lesson file and checks that it is still lesson 1a, first in order, and that its title is the one in the words, so renaming the lesson cannot leave the words wrong.

### Accessibility

The locked card is a section with its own h2, and the screen keeps its h1, "Start tummy time", so the tab and the buttons lead where they said. The Home tile's link name starts with its visible words, then adds a full stop and 'Go to the lesson "What Is Tummy Time?"' for screen readers only (WCAG 2.5.3, label in name). The tile keeps the same size as before, far above 44 px. axe runs on Home and on the locked timer, signed in and out.

## 3. The steps, in order, old -> new

1. `plan/timer-lock.ts` (new): `TIMER_OPENS_AFTER = "what-counts-as-tummy-time"`, `timerIsOpen(done)`, and the hook `useTimerOpen()`, which also answers yes while a timer runs.
2. `strings/en.ts`: old, no words for a closed timer. New, `timerLock` with `heading`, `body`, `go`, `tile` and `tileHint`.
3. `pages/TimerLocked.tsx` (new): `TimerLocked`, the screen, and `TimerGate`, which shows its children when the timer is open and `TimerLocked` when not.
4. `App.tsx`: old, `<SignedInOr ...>` was the route's element. New, `<TimerGate>` wraps it.
5. `pages/Home.tsx`: old, the lead's first tile always linked to `/start-tummy-time`, and Today always had its play button. New, with the timer closed, the tile links to `/lessons/what-counts-as-tummy-time` with a lock icon and the new words, and the play button is not drawn.
6. Tests first, then the code: `timer-lock.test.tsx` checks Home and the Timer route locked before the lesson and open after it, the coach and "When to call" still opening, the timer opening without a reload, and a running timer never hidden. Its behavior tests failed before steps 3 to 5 and pass after.
7. Existing tests: those about the timer itself, or about Home with the timer open, now mark Lesson 1a done in their setup. No check was removed or loosened. One check was reworded: the signed-out timer test used to check that localStorage was empty after timing; the setup now puts lesson progress there, so it checks that the only entry is that progress, unchanged, which still proves the timer wrote nothing. Browser tests (not run here) use `openTheTimer` from `e2e/timer-helpers.ts`, which adds the lesson to the stored list and reloads: `e2e/home.spec.ts`, `screens.spec.ts`, `log.spec.ts`, `policy.spec.ts`, `update.spec.ts`, and in the demo `demo.spec.ts`, `hero-size.spec.ts`, `install.spec.ts`, `slim-buttons.spec.ts` and `tour.spec.ts`. The client's screen tour now takes a "timer-locked" picture first, then opens the timer, so its "timer-signed-out" and "timer-signed-in" pictures (and their axe, 44 px and overflow checks) are of the real timer again.
8. Review fixes: `TimerGate` keeps the timer once shown (see "Things that never lock"); the coach's last link (its words, "Start the first lesson", are in the coach's `babyCrying` group, so the clinician's word-list sign-off covers them, and the review pack shows them as a new row, `apps/web/src/content/review-pack.ts`); plain words on the Home tile; straight quotes like the rest of the catalog. `demo-screens.test.tsx`'s "ends on Start the timer" test now marks Lesson 1a done in its setup.
9. Second-review fix: "How to log", the last step of the short start for a new helper (`pages/caregivers/ShortStart.tsx`), began with "Tap Start tummy time", which led a new helper straight to the locked timer. Old: the four steps always. New: while `useTimerOpen()` is false, a first step comes before them, `howToLog.firstLesson` ('First, finish the lesson "What Is Tummy Time?" to open the timer.', the same words as the locked timer), using the same lesson title as the locked timer. Two tests in `timer-lock.test.tsx` (with axe) check the step is there before the lesson and gone after it; the first fails on the code before this step.

## 4. Build it yourself, and run it

Run in a terminal in the repo folder:

```
pnpm install --frozen-lockfile
pnpm build:shared
pnpm --filter @tummy/web test
pnpm lint
pnpm typecheck
pnpm build
pnpm check:size
```

To see it, run `pnpm --filter @tummy/web dev` and open the address it prints in the browser's phone view. On Home the first tile says "Timer opens after the first lesson", and the Timer tab shows the locked card. Tap "Start the first lesson", go through "What Is Tummy Time?" and tap Finish. Go back to Home: the tile says "Start tummy time" again and the timer works. To start over, use "Start over on this phone" on the About screen, which clears the lesson list on this phone.

## Credits

No new libraries or assets. The lock icon is from the Phosphor set already in the app (see `CREDITS.md`).

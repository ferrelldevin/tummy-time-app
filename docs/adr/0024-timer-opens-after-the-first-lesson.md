# 0024: The timer opens after the first lesson

Status: Proposed (the project lead decided the behavior on the client's suggestion; this record waits for the project lead's OK on the pull request).

## Context
- The client suggested that a family should learn what tummy time is before they time it. The project lead decided to follow that: the tummy time timer opens only after the family finishes Lesson 1a, "What Is Tummy Time?" (`content/lessons/what-counts-as-tummy-time.md`). That lesson leads with the safety basics (baby awake, always watched, on a firm, flat surface) and tells tummy time apart from sleep.
- Before this, the timer was open from the first screen, signed in or not, and five places led to it: Home's "Start tummy time" tile, Today's round play button on Home, the Timer tab in the bottom bar, the log's "Start tummy time" button, and the crying coach's "Start the timer" and "Back to the timer" links. All five go to one address, `/start-tummy-time`.
- The phone already keeps which lessons are done (`tummy-plan` in localStorage, `done`, in `docs/data-map.md`). Lesson order (ADR 0013, ADR 0017) reads the same list.

## Decision
- One rule in one place: `apps/web/src/plan/timer-lock.ts`. The timer is open when `done` holds `what-counts-as-tummy-time`. Nothing new is stored.
- One gate on the timer's address: `TimerGate` (`apps/web/src/pages/TimerLocked.tsx`) wraps the `/start-tummy-time` route in `App.tsx`, outside the sign-in check, so signed in or signed out the timer waits for the same lesson. Until then the screen keeps its title, "Start tummy time", and shows a calm card: "First, a short lesson", 'Finish the lesson "What Is Tummy Time?" to open the timer.', and one button, "Start the first lesson" (the same words as the crying coach's link to that lesson).
- Home does not send people to a closed screen. Its "Start tummy time" tile becomes a tile in the same place that says "Timer opens after the first lesson" and goes to the lesson (screen readers also hear 'Go to the lesson "What Is Tummy Time?"'). Today's play button is not drawn until the timer opens.
- A timer that is already running is never hidden, whatever the lesson list says. And once the timer screen has been shown open, it stays open until the person leaves it: if lesson progress is cleared while timing ("Start over on this phone", or a sign-out in another tab), Stop still shows the time, or that it could not be saved, and focus stays on the button.
- The crying coach's last step offered "Start the timer". Before the first lesson it offers "Start the first lesson" instead, going to that lesson, so the coach never ends on a closed screen.
- Never locked: the crying coach ("Baby crying? Try this") and "When to call". Not changed: adding a time by hand (`/log/add`), which is a separate question.
- The Timer tab stays in the bar, with the same name and icon, so the bar keeps five tabs in the same places; tapping it shows the locked card.

## Options not taken
- **Hide the Timer tab and the other ways in.** Five places to change, and a bar that changes shape is harder to learn. One gate on the address closes every way in, including ones added later.
- **A new stored "timer unlocked" flag.** It would need a data map change and could drift from the lesson list. The lesson list is already the truth.
- **Lock only when signed in.** The signed-out timer is the first thing a new family can try; the lesson is open to them too, so the same rule holds.

## Consequences
- Lesson progress is kept on each phone, not with the family's account. A second caregiver on another phone, or anyone after signing out (which clears lesson progress on that phone), sees the timer locked until that lesson is done on that phone.
- The demo's sample family has four weeks of sample sessions but no lessons done: lesson progress is not part of the sample data. A fresh demo visitor sees the timer locked until they finish Lesson 1a; the demo's own browser walk finishes it first.
- The new caregiver's "How to log" screen says "Tap Start tummy time when your baby starts." Until that caregiver's phone has Lesson 1a done, that leads to the locked card.
- Browser tests that time a tummy time from a fresh phone first mark Lesson 1a done (`e2e/timer-helpers.ts`, `openTheTimer`).

## Reopen if
- The client or the project lead wants the lock to follow the family's account, not the phone (that needs lesson progress on the server, a data map change).
- Adding a time by hand should wait for the lesson too.
- Lesson 1a is renamed, renumbered or split: `TIMER_OPENS_AFTER` and the words in `en.timerLock` follow it (a test checks the title and code against the lesson file).

## Amendment: the Home tile names the action

After Devin's review of the redrawn screens, the Home tile says "Start the first lesson" (the same words as the timer screen's button) with a book icon, not a lock. A lock on the one button that opens the path read as "this is locked". The lock stays on the Timer tab and on the timer screen's second step. Screen readers hear 'The lesson is "What Is Tummy Time?". The timer opens after it.' after the visible words. Lesson 1a's last screen also leads to the timer once the lesson is done (walkthrough chapter 66). Nothing new is stored.

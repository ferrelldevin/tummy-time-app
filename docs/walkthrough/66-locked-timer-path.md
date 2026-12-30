# 66. From the locked timer, all the way to the timer

## What was built?

The timer opens after the first lesson, "What Is Tummy Time?" (ADR 0024). Before that, the Timer tab shows a screen that sends the family to the lesson. But the lesson's last screen only offered the next lesson, When to call and All lessons. Nothing led back to the timer they had asked for.

Now, once that lesson is marked done, its last screen shows **Start tummy time** as the main button. The next lesson moves to second place. Other lessons are unchanged. Nothing new is stored: the app already keeps which lessons are done on the phone.

## Why this way?

- The family tapped Timer first. The lesson was a step on the way, so the way back is the main action.
- Only lesson 1a opens the timer, so only lesson 1a gets the button. A test checks that another lesson does not.
- The button only shows after Finish, because before that the timer is still closed and the button would lead to the locked screen again.
- Alternatives considered: sending people back to the timer by themselves after Finish (surprising, and it hides "Done. Nice work."), or adding a line of text (easy to miss).

## What were the steps, in order?

1. Read `TimerLocked.tsx` (the locked screen) and `FinishScreen` in `GuidedLesson.tsx` to confirm nothing led back.
2. In `FinishScreen`, import the lesson that opens the timer:

   old:
   ```tsx
   import { howChoices, planStore, usePlan, type How } from "../plan/store";
   ```
   new:
   ```tsx
   import { howChoices, planStore, usePlan, type How } from "../plan/store";
   import { TIMER_OPENS_AFTER } from "../plan/timer-lock";
   ```
3. Work out whether this lesson opens the timer:

   old:
   ```tsx
   const isDone = done.includes(lesson.id);
   ```
   new:
   ```tsx
   const isDone = done.includes(lesson.id);
   const opensTimer = lesson.id === TIMER_OPENS_AFTER;
   ```
4. Show the button once it is done, and make the next lesson second:

   old:
   ```tsx
   {next ? (
     <Link to={`/lessons/${next.id}`} appearance={isDone ? "primary" : "secondary"} block>
   ```
   new:
   ```tsx
   {isDone && opensTimer ? (
     <Link to="/start-tummy-time" appearance="primary" block large>
       <Icon name="timer" />
       {en.home.startTummyTime}
     </Link>
   ) : null}
   {next ? (
     <Link
       to={`/lessons/${next.id}`}
       appearance={isDone && !opensTimer ? "primary" : "secondary"}
       block
     >
   ```
   The words "Start tummy time" are the string Home already uses, so there is no new text to review.
5. Added two tests to `src/pages/timer-lock.test.tsx`. The first walks the path: the locked Timer screen, its link into lesson 1a, the last screen (no timer button before Finish), Finish, the new button as the main one ahead of the next lesson, an accessibility check, and the open timer. The second checks that another lesson gets no timer button.
6. Checked that the first test fails without the change (it did), then ran the lesson tests, types and lint.

7. An independent review of the screens found that Home's tile, the one button that opens the path, showed a lock and read as "locked". The tile now names the action with the timer screen's own words and a book icon. In `src/strings/en.ts`:

   old:
   ```ts
   tile: "Timer opens after the first lesson",
   tileHint: 'Go to the lesson "What Is Tummy Time?"',
   ```
   new:
   ```ts
   tile: "Start the first lesson",
   tileHint: 'The lesson is "What Is Tummy Time?". The timer opens after it',
   ```
   and in `src/pages/Home.tsx`:

   old:
   ```tsx
   <Icon name="lock" />
   ```
   new:
   ```tsx
   <Icon name="book" />
   ```
   The existing tests already check the tile by its words, so they cover the new label. ADR 0024 has an amendment saying why.

8. The same review read "Thanks for telling us." on the last screen as stray, because the question it answers ("I did it") is two screens back. It now says what they told us:

   old:
   ```ts
   savedDone: "Thanks for telling us.",
   ```
   new:
   ```ts
   savedDone: "Thanks for telling us you tried it.",
   ```

9. The last screen said "Nice work" twice: in its heading and in the done note. The heading now names what follows it, a one-line summary of the lesson, and it reads right before Finish too:

   old:
   ```ts
   finishTitle: "Nice work",
   ```
   new:
   ```ts
   finishTitle: "What you learned",
   ```

## How would I build it myself?

```bash
pnpm install
pnpm build:shared
cd apps/web
pnpm vitest run src/pages/timer-lock.test.tsx src/pages/GuidedLesson.test.tsx
```

## How do I open it and follow along?

1. Start the app (`pnpm --filter @tummy/web dev`) on a fresh browser profile, so no lesson is done.
2. On Home, the first tile says **Start the first lesson** with a book. Tap **Timer** instead. You see "First, a short lesson".
3. Tap **Start the first lesson** and go through the lesson to the end. Tap **Finish**.
4. **Start tummy time** is now the main button. Tap it: the timer opens.

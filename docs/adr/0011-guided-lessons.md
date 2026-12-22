# 0011: Guided lessons, one screen at a time

Status: Accepted (Dec 8, 2026). Its pull request ("Guided lessons") merged into `main` with Devin's OK, which was the condition this record set.

## Context
- The client's sample lesson (received 2 Dec 2026) is a sequence of short screens: welcome, learn (with a short video), sort pictures, remember, try it with your baby, finish. Each takes seconds, and the whole lesson aims at under five minutes.
- The app's lessons so far (ADR 0006) are one scrolling page: goal, video, steps, quick checks, "Mark as done". That shape does not fit a lesson built as a sequence.
- The practice activity can be done now or saved for later, and the client wants a gentle check-in about it on a later visit.
- Lessons must stay files, not code (ADR 0006), so the client's team can add the rest of their 19 lessons without a programmer.

## Decision
- A lesson file may list `screens`. Each screen has a `type`: `intro`, `learn`, `sort`, `remember`, `try` or `finish`. A lesson with `screens` opens in the guided player (`apps/web/src/pages/GuidedLesson.tsx`); a lesson without it keeps the scrolling page. Both kinds live in the same folder and the same list.
- The schema (`packages/shared/src/content.ts`) enforces the shape: starts with `intro`, ends with `finish`, at most one `try`, every sort answer is one of its groups, every picture has alt text, a video needs captions and a transcript. The content test runs on every pull request.
- Button words ("Let's go!", "Got it!", "I did it!") come from the string catalog, not the file, so they read the same in every lesson and can be translated.
- Picture-sort answers are not stored, like quick checks. The `try` result ("done" with an optional fixed "How did it go?" answer, or "later") is stored on the phone only, in the existing `tummy-plan` entry, as approved in `docs/data-map.md` on 3 Dec 2026.
- The check-in is a dialog shown at most once per visit, only on a later visit than the one that saved the activity, and on a lesson other than the one that saved it. "Not yet" keeps asking on later visits; "Close and don't ask again" stops it; Escape only puts it off.
- The draft label shows on every screen of a draft guided lesson (a test checks each screen), not only the first, because a caregiver can open the lesson part way through ("Try it now").
  > Changed 15 Dec 2026, by Devin's direction: lesson screens no longer show the big draft label. A draft lesson shows the small "Draft" tag where it is picked and beside the step count on every screen, so a lesson opened part way through is still marked, and the "Draft" badge in the header opens "Draft. Not yet reviewed by a clinician." on every screen. The tests check each screen for the tag and for no draft box. See `docs/walkthrough/33-one-test-notice.md`.

## Options not taken
- **A separate lesson system for guided lessons.** Two content formats, two lists, two sets of rules. One schema with an optional field keeps one folder, one test and one list.
- **Storing the activity on the server now.** It would follow the family across phones, but it needs new database rows, a sync design and Fable review (Block 13 card). Phone only is enough for the prototype, and the data map says what moving it would take.
- **Timed or repeated reminders.** The client asked to avoid nagging; once per visit, with a way to stop, is the least pushy design that still follows up. Push notifications would need consent and a server.

## Consequences
- The client's other lessons can be written in either shape. A team member converts a scrolling lesson by adding `screens`.
- Picture sorts teach by pictures, so every sort picture needs the clinician's check before sign-off (threat model 16a).
- The activity answers could become research data later. That waits for the IRB (Block 15); until then they are only used to follow up with the same caregiver.

## Reopen if
- The client wants the activity history on every phone of a family (server storage).
- A lesson needs two activities, branching, or a screen type not listed here.

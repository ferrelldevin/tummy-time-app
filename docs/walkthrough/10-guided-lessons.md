# Guided lessons: one screen at a time

This chapter explains how a lesson became a short sequence of screens: learn, sort pictures, remember, try it with your baby, finish. (Chapter 21 later added two screen types, numbered `steps` and a one-question `check`, and an optional photo in place of a drawing.) It covers the content format, the player, the saved activity and the check-in on a later visit, and how each was tested. Read it with the code open. Section 5 tells you how to run it.

**Where this stands.** Built on branch `lesson-1a-guided` (draft pull request, stacked on the data-map pull request, which is stacked on the client demo). Checked by unit tests and by browser tests at two phone sizes, in day and night themes and at 200% text. Not yet checked on a real phone or with a screen reader by a person. The lesson is a placeholder: its words are the team's, written to the client's screen-by-screen pattern, and no clinician has read them.

## 1. What was built

| Piece | Where | Has it run? |
|---|---|---|
| `screens` in the lesson schema, with its rules | `packages/shared/src/content.ts` | Yes: 8 schema tests, plus the check on every real lesson file |
| The guided player | `apps/web/src/pages/GuidedLesson.tsx` | Yes: unit tests and the demo browser tests |
| Picture sort (not saved) | `SortScreen` in the same file | Yes |
| "Try it": done, how it went, or later | `TryScreen`, `HowItWent` in the same file | Yes |
| Activities saved on the phone | `apps/web/src/plan/store.ts` (`saveActivity`, `closeCheckIn`) | Yes: store tests, including a malformed-data test |
| The check-in on a later visit | `apps/web/src/pages/ActivityCheckIn.tsx` | Yes: unit tests and the demo browser test |
| Close button told apart from Escape | `apps/web/src/components/Dialog.tsx` (`onCloseButton`) | Yes |
| Shared video block | `apps/web/src/components/LessonVideo.tsx` | Yes: the old lesson tests still pass unchanged |
| Four new drawings | `apps/web/src/components/Illustration.tsx` (`crib`, `mat-asleep`, `chest-asleep`, `guide`) | Yes, seen in a browser |
| First guided lesson | `content/lessons/what-counts-as-tummy-time.md` | Yes |
| Data map, ADR, threat model rows | `docs/data-map.md`, `docs/adr/0011-guided-lessons.md`, `docs/threat-model.md` (13a, 16a) | Text |

## 2. Why this way

**One format, an optional field.** The client's lesson is a sequence, but most of the app's rules (files not code, `placeholder` until signed off, captions on every video) already exist for lessons. Adding an optional `screens` list keeps one folder, one schema test and one lesson list. A lesson without `screens` behaves exactly as before, which the unchanged old tests prove.

**A discriminated union.** Each screen has a `type`, and Zod's `discriminatedUnion("type", [...])` picks the right rules for each. TypeScript narrows the same way: inside `screen.type === "sort"`, the code can use `screen.groups` with no casts. One `superRefine` then checks the list as a whole (intro first, finish last, one activity).

**Buttons are not content.** The file says what a screen teaches; the app decides what its button says. That keeps every lesson consistent and every word in the string catalog, where the reading-level test and a future translation can reach it.

**Store the least.** Sort answers are a practice, not data: nothing is saved. The activity result is saved only because the client wants a follow-up, and only as fixed choices on the phone. The field went into `docs/data-map.md` first, in its own pull request, with Devin's approval. That is the repo rule for any new stored field.

**Follow up without nagging.** The check-in waits for a later visit (the lesson says "We'll ask you about it next time"), shows at most once per visit, never on the lesson that saved the activity, and has a real "stop asking" choice. Both "this visit" memories (what was shown, what was just saved) are plain values in the module, not storage: opening the app, or coming back to it after 30 minutes or more out of sight, starts a new visit (phones often keep a page in memory, so a reload alone is rare), and nothing new is written for it.

**Escape is not a decision.** The dialog's close button means "don't ask again". Escape might be an accident, so it only closes. To tell them apart, `Dialog` got an `onCloseButton` callback that runs only for the button.

## 3. The steps, in order

1. Data map first (separate pull request): the activity fields, phone only, approved.
2. Schema: screen types, list rules, exports. Tests for each rule, written to fail on a broken file.
3. Store: `activities` in the plan, read through a strict filter, cleared with everything else.
4. Strings: every new word in `en.ts` under `guided`.
5. Drawings: four new scenes in the existing style. Each was looked at in a browser (section 6 says what that found).
6. Shared video block, then the player, then the check-in, then the route that picks the player.
7. Tests: the player, every screen with axe, the check-in rules. Then the demo browser test walks the whole lesson, and a new browser test checks every screen at 200% text and in the night theme.
8. Docs: ADR, lesson guide, credits, threat model, this chapter.

## 4. Build it yourself

To add a screen type (say, a short "choose one" question; chapter 21 shows a real one, the `check` screen):

1. In `content.ts`, write a `z.strictObject` with `type: z.literal("choose")` and its fields, and add it to `screenSchema`'s list.
2. Run `pnpm build:shared`. TypeScript now fails in `GuidedLesson.tsx` wherever a screen type is missing a branch, if you wrote the branches as a complete `switch`. (This file uses one `if` per type; add yours next to the others.)
3. Add its words to `en.ts`, its component to `GuidedLesson.tsx`, and a test that renders it and runs `axeViolations`.
4. Add a schema test that a broken file is refused, and a line in `docs/adding-a-lesson.md`.

## 5. Open it and follow along

Runs in: a terminal, in the repo folder

```bash
pnpm install
pnpm build:demo
DEMO=1 pnpm --filter @tummy/web exec vite preview --port 4175
```

Open `http://127.0.0.1:4175`, go to Lessons, and open "What Is Tummy Time?". Tap "I'll do that later" on the activity, finish, then open any other lesson: the check-in appears once.

The tests:

```bash
pnpm --filter @tummy/shared test          # schema rules
pnpm --filter @tummy/web exec vitest run src/pages/GuidedLesson src/plan
pnpm test:e2e:demo                        # browser, two phone sizes
```

## 6. What is still not proven

- **A person on a real phone.** VoiceOver and TalkBack have not been run on these screens. The focus moves (to each new screen's heading, to "Picture 2 of 5", to "How did it go?") are tested in jsdom and in Chromium only.
- **The pictures teach.** A picture sort asks caregivers to judge safety from a drawing. Looking at the first build in a browser showed the "safe sleep" crib drawing with a loose blanket, which safe-sleep guidance says not to use. It was redrawn with a fitted sleep sack before this was committed. Every sort picture still needs the clinician's check (threat model 16a).
- **The words.** Written by the team to the client's pattern, at the style guide's reading level, marked placeholder. The client's own lesson text replaces them after her review.
- **Found by the independent review, and fixed before merge:** the check-in fired in the same visit as "Later"; focus was lost when answering "Yes" in the check-in; the finish screen said "Lesson done" before Finish was tapped; "firm, flat surface" and a warning about the grown-up getting sleepy were missing from the screens; the draft label was tested on the first screen only. The new safe-sleep lines were added to the style guide as team proposals.
- **Step count not announced.** Focus moves to each screen's heading; "Step 2 of 6" sits above it and a screen reader reaches it only by reading back. To check with VoiceOver and TalkBack.
- **"Safety first" ordering.** The client asked for the safety lesson to be required before later lessons. Not built here: it belongs with pathways (Block 11).

Written with AI assistance. Waiting for review by Devin Ferrell.

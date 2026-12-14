# The lesson path from the client's lesson map

This chapter covers one change on top of chapter 12: the lesson path now follows the client's own lesson map instead of the path the team guessed. Read chapter 12 first; this one only explains what changed and why. Section 5 tells you how to run it.

**Where this stands.** Built as a pull request into the chapter 12 branch, for Devin's review. Checked by unit tests and by the demo browser tests (two phone sizes, day and night, 200% text, axe on every screen). The full browser tests that need the database run in CI. Not yet checked on a real phone or with a screen reader by a person. Every lesson word is still a placeholder. Her titles are hers; the lesson words are the team's, and no clinician has read them.

## 1. What was built

| Piece | Where | Has it run? |
|---|---|---|
| `opensAfter` now means ALL of the listed lessons | `packages/shared/src/content.ts`, `apps/web/src/plan/path.ts` (`isOpen`) | Yes: unit tests |
| `code` (her lesson number) and `planned` (in her map, not written yet) | `packages/shared/src/content.ts` | Yes: schema tests |
| Index check: no two lessons with one number; "can every lesson open?" uses "all of" | `packages/shared/src/lesson-files.ts` (`checkLessonOrder`) | Yes: index tests |
| `branch`, "Pick one" and "Extra" removed | `content.ts`, `path.ts`, `LessonRow.tsx`, `strings/en.ts`, `styles.css` | Yes: type check finds no use left |
| Locked rows name only the lessons still to do, joined with "and" | `components/LessonRow.tsx` (`afterText`), `pages/LockedLesson.tsx` | Yes: page tests with axe |
| "Coming soon" rows and screen for planned lessons | `LessonRow.tsx`, `LockedLesson.tsx`, `strings/en.ts` | Yes: page tests |
| Her number shown on each row (1a, 2c ...) | `LessonRow.tsx` | Yes: page test |
| 9 lesson files given her number, title and order | `content/lessons/*.md` | Yes: content and reading level tests |
| 2 new short lessons (1c, 2a) and 8 planned ones | `content/lessons/when-to-begin.md`, `different-starting-points.md`, and the 8 files with `planned: true` | Yes: content tests |
| Decision record revised, lesson guide updated | `docs/adr/0013-lesson-order.md`, `docs/adding-a-lesson.md` | Text |

Her map, as the app now reads it (written lessons in plain text, planned ones in brackets):

```
1a What Is Tummy Time?         1b Why Tummy Time Matters      [4d confidence]
   |         |                    |
1c When to   3a Safe spot         2a Different starting points (born early)
   begin        |                 |
   |            |                 2b Corrected age (born early)
2c Good time  <- needs 1a AND 1c
   |     \
   |      4b Daily life
[2d Ready cues] -> [2e Stop cues]
   \                 |
    3b Ways to do it <- needs 2d, 2e AND 3a
         |
    [3c Comfort and movement]
     |        |        |          \
  4a Crying  [4c Hard] [5a Progress] [3d Born early, needs 2a too]
  (needs 2e)  (needs 2e)    |            |
                       [5b Small wins]  4e Medical needs (needs 3d AND 4c)
```

The demo slice a family can walk today: 1a and 1b at the start, then 1c and 3a, then 2c, then 4b. A family whose baby came early also gets 2a and 2b.

**Changed later (chapter 21, ADR 0017).** This chapter's version kept a lesson locked behind a lesson in brackets, so 3b, 4a and 4e could never open. Now a planned lesson never blocks a written one: in its place, the lesson waits for what the planned lesson waits for. So 3b opens after 2c and 3a, 4a after 2c and 3b, and 4e after 2a, 2c and 3b. The map above is unchanged; only how the app reads it changed. The rule is inferred and still has to be confirmed with the client.

## 2. Why this way

- **Follow the client's map, not our guess.** The lessons are hers. Chapter 12 said her spreadsheet would replace the guessed path "as a content change". That was almost true: the data moved into the files, but her map needed one rule we did not have.
- **"All of" instead of "any one of".** In her map, 2c needs both 1a and 1c. With "any one of", finishing 1a alone would open 2c. One word in `isOpen` changes: `some` becomes `every`. The same word changes in the index check, so a lesson that waits on a lesson that can never open is still caught.
- **Planned lessons as real files.** The client asked to see how lessons depend on each other. Showing only the written ones would hide most of her map, and a lesson waiting on a missing file would be refused by the index check. A file with only a title, a goal and `planned: true` keeps one source of truth: when someone writes the lesson, they edit that same file.
- **Keep the lesson IDs.** The phone stores the IDs of lessons marked done (`docs/data-map.md`). Renaming files would quietly undo a family's progress. So the files keep their IDs and get her number in a new `code` setting. Nothing new is stored, so the data map does not change.
- **Drop what her map does not use.** The choice step (`branch`) existed only for our guessed path. Leaving unused code in is a feature nobody asked for, and it would have to be tested and explained forever.
- **The reading level test stays.** Two of her titles scored above 8th grade, so those two use plain versions. The test was not changed.

## 3. Each step, in order

1. **Read her map.** List every lesson with its number, priority, who it is for (all, all with notes for babies born early, born early only) and what it needs first. Match each to a file we have, if any.
2. **Change the rule and its tests first.** In `path.test.ts`, write a lesson that waits for two lessons and expect it to stay locked until both are done. Run it and watch it fail. Then change `some` to `every` in `isOpen` and watch it pass.
3. **Remove `branch`.** Delete it from the schema. The type checker then lists every place that used it (`pickOne`, the "Extra" state, the branch rules in the index check). Remove each one, and the strings and style that only they used.
4. **Add `code` and `planned` to the schema**, with tests that refuse a bad number, a repeated number, and a planned lesson with words in it.
5. **Show the new states.** `lessonState` returns `planned` for an unwritten lesson. `LessonRow` shows "Coming soon" for it and her number in the round badge. `LockedLesson` says "This lesson is coming soon" when opened by its address.
6. **Edit the lesson files.** For each matched file: set `code`, the new `order`, her title and her `opensAfter`, then raise `version` by one. Add the two short new lessons and the eight planned ones.
7. **Record the versions.** Run `pnpm content:versions`. It refuses a changed lesson whose version was not raised.
8. **Fix the tests that named the old path,** in the page tests and the demo browser test. Each now checks her path: the "all of" lock, "Coming soon", and the next lesson.
9. **Revise ADR 0013 and the lesson guide**, so the next person knows why the rule changed.

## 4. Build it yourself

- Start from chapter 12's branch. Pick one lesson that waits for two. Write the test in `path.test.ts` first, then the one-word change.
- Add one planned file by hand, for example `content/lessons/cues-ready-to-play.md`, and see it appear as "Coming soon" on Lessons.
- Try to break it: give two files the same `code`, or give a planned file a step. Run `pnpm test` and read the plain-words error from the index check.

## 5. How to run it

Runs in: a terminal, in the repo folder

```bash
pnpm install
pnpm test
pnpm build:demo
pnpm --filter @tummy/web exec vite preview --port 4175
```

Open `http://127.0.0.1:4175`, answer Getting started, then open Lessons. You should see 1a and 1b open, 1c and 3a with "Opens after What Is Tummy Time?", 2c with "Opens after What Is Tummy Time? and When Should Tummy Time Begin?", and several rows that say "Coming soon". Finish 1a: 1c and 3a open, and 2c now names only 1c.

The demo browser tests, with Chromium installed elsewhere:

```bash
PW_CHROMIUM_PATH=/path/to/chrome pnpm test:e2e:demo
```

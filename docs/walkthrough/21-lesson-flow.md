# Short lesson screens and an unblocked path

This chapter follows the client's call notes on lesson flow: one short screen at a time (about 3 sentences, at most 1 question), a one-question check screen, a place for the client's photos, and lessons that were stuck behind lessons nobody has written yet. Read chapter 10 (guided lessons) and chapter 13 (the client's lesson map) first. Section 5 tells you how to run it.

**Where this stands.** Machine checks only: unit tests (937 in the web app, 182 in the shared package; the API's 385 were not touched or rerun after review fixes), lint, types, both builds and the size check. The browser tests were updated by reading them but not run here; CI runs them. Not yet seen on a real phone. All lesson words are still placeholder: no lesson sentence was added, changed or removed, so nothing new needs a clinician. One app sentence was removed because it stopped being true: Home's "The rest are still being written." (section 2).

## 1. What was built

| Change | Where | Has it run? |
|---|---|---|
| A planned lesson no longer blocks a written one | `apps/web/src/plan/path.ts` (`waitingFor`) and its callers | Yes: unit tests on made-up lessons and on the real map |
| Locked lesson screen uses the same rule | `apps/web/src/pages/LockedLesson.tsx` | Yes: page tests |
| `steps` and `check` screen types, optional intro text, finish text and learn heading | `packages/shared/src/content.ts` | Yes: schema tests |
| A lesson with screens may not also have top-level steps, checks, video, captions, transcript or text under the settings | same file | Yes: schema tests |
| Text under the settings of 1a, 2c, 3b, 4b and 4a moved onto their screens | `content/lessons/*.md` | Yes: content tests, string comparison |
| Photo field (`src`, `alt` key, `credit`) | same file, `apps/web/src/strings/en.ts` (`photoAlt`, `guided.photoCredit`) | Yes: schema and player tests; no photo ships |
| The player shows the new screens and the photo frame (a photo shows even with no drawing named; its credit only under the photo) | `apps/web/src/pages/GuidedLesson.tsx`, `components/PhotoSlot.tsx`, `components/StepList.tsx`, `components/QuickCheck.tsx`, `styles.css` | Yes: unit tests with axe on every screen |
| Home names the lesson a locked plan lesson waits for, with a link | `apps/web/src/pages/home/NextLessonCard.tsx`, `components/LessonRow.tsx` (`AfterLinks`), `strings/en.ts` | Yes: page tests and a test over every set of answers |
| Seven demo-path lessons re-split | `content/lessons/*.md`, `content/lesson-versions.json`, `packages/shared/src/content-index.generated.ts` | Yes: content tests |
| A test that keeps demo-path screens short | `apps/web/src/content/content.test.ts` | Yes |
| Clinical review pack knows the new screens | `apps/web/src/content/review-pack.ts` | Yes |
| Browser tests walk the new screens | `apps/web/e2e-demo/demo.spec.ts`, `apps/web/e2e/screens.spec.ts` | Not run here |
| Decision record, lesson guide | `docs/adr/0017-short-screens-and-planned-lessons.md`, `docs/adding-a-lesson.md` | Text |

Screens per lesson ("scrolls" means one long page):

| Lesson | Before | After |
|---|---|---|
| 1a What Is Tummy Time? | 6 | 6 |
| 1b Why Tummy Time Matters | scrolls | 8 |
| 1c When Should Tummy Time Begin? | scrolls | 6 |
| 3a Choosing a Safe Tummy-Time Environment | scrolls | 8 |
| 2c Choosing a Good Time for Tummy Time | 6 | 7 |
| 4b Finding Time for Tummy Time in Daily Life | 7 | 9 |
| 2a Different Starting Points (born early) | scrolls | 4 |
| 2b Using Corrected Age (born early) | scrolls | 8 |
| 3b Different Ways to Do Tummy Time (off the demo path) | 8 | 8 |
| 4a When Your Baby Cries (off the demo path) | 7 | 8, then 9 (follow-up) |
| 4e Tummy Time for Preterm Infants With Medical or Motor Considerations (off the demo path, follow-up) | scrolls | 8 |

## 2. Why this way

**Move sentences, never write them.** The words are waiting for a clinician. If a sentence keeps its exact words, moving it to its own screen is layout, and the review stays valid. So the scrolling lessons' steps and quick checks needed screens that could hold them as they are. That is why `steps` and `check` copy the top-level rules exactly, and why intro text, finish text and the learn heading became optional: a scrolling lesson has no welcome line, and making one up would be new wording. An intro with no text shows the lesson's goal, which is already reviewed text.

To prove nothing changed, a small script read each lesson before and after and compared every caregiver string as a multiset (the same strings, the same number of times). All 8 files matched.

**One question per screen means one check per screen.** A `check` screen holds exactly one quick check. It uses the same `QuickCheck` component as the scrolling page, so its feedback is in the same live region and its choices keep their 44 px targets. "Next" appears only after a pick: a caregiver who taps on without answering learns nothing, and the picture sort already works this way.

**Steps keep counting.** A list of four steps split over two screens should still read 1, 2, 3, 4. `StepList` takes the first number. HTML's `start` attribute tells screen readers, and a CSS `counter-reset` makes the drawn numbers match.

**A screen with screens shows only screens.** Before this change a lesson could have both `screens` and top-level `steps`, and the steps were silently never shown. The schema now refuses that, with a message that says where to move them.

The same was true of the Markdown text under the settings (`body`), and a review caught it: the lead line "Baby awake, always watched, on a firm, flat surface." never reached families in 1a, 2c, 3b, 4b and 4a, nor the care-team lines in 4b and 4a. Fixing only those five files would leave the trap for the next lesson, so the fix is in two parts. First the sentences move, word for word, the way 1b, 2b and 3a were done: the safety line becomes the first paragraph of the first learn screen, and a care-team line gets a learn screen of its own after the other learn screens. Then the schema refuses a body (and top-level captions or a transcript, which the player only reads from a learn screen) on any lesson with screens. The same string comparison as above matched for all five files.

**Say what is true, with words already reviewed.** Once unwritten lessons stopped blocking, Home's "The rest are still being written" could only show when a plan lesson waited on a *written* lesson outside the plan, so it was wrong every time it showed. Rather than write new words, the card reuses the lesson list's own: each locked plan lesson, then "Opens after" and the lessons it waits for, each a link. A test tries every possible set of Getting started answers (800) and checks that a lesson still locked at the end always waits for written lessons, so the old sentence's case no longer exists and the sentence was dropped.

**A credit belongs to its photo.** If a photo fails to load, the drawing takes its place, so a "Photo: ..." credit under it would credit the wrong thing. `PhotoSlot` already knows whether the photo is showing, so it now decides whether the caption shows. And a remember panel or try screen that names only a photo now shows it, with the guide drawing as the fallback, as intro and finish already did.

**A test, not a promise.** `content.test.ts` counts sentences on every demo-path screen (a question and its explanation count too) and fails above 4. The one screen that could not be split is listed by name in the test with the reason, so a new exception has to be written down to pass.

**The photo description lives in the string catalog.** Every word on screen belongs in `en.ts`, where the reading-level test and a future translation can reach it. So `photo.alt` in a lesson file is a key, and a test checks that every key exists. If a description is missing, the screen keeps its drawing rather than showing a photo with no alt text.

**Read the map differently, do not edit it.** The map is the client's. 3b waits on 2d and 2e, which are planned, so 3b could never open. Editing 3b's `opensAfter` would work until someone writes 2d and forgets to put it back. Instead, `waitingFor` replaces a planned lesson with what that lesson waits for, recursively, and stops if the map loops. A written lesson still blocks, a planned lesson still never opens, and an ID that names no lesson still locks, as before. Treating planned lessons as done was the other option, but then 3b would open after 3a alone, earlier than the client's map allows. This rule is our reading of the call notes, so ADR 0017 marks it as inferred.

## 3. Step by step

1. **Path rule first, with failing tests.** In `path.test.ts`, the old test "a planned lesson never opens, and the lessons after it stay locked" was replaced by tests for the new rule: a planned lesson still never opens; it no longer blocks; a written lesson still blocks, even behind two planned ones; a loop does not hang. Then tests on the real map: 3b, 4a and 4e open with exactly the written lessons they wait for, and stay locked if any one is missing.
2. **Write `waitingFor` in `path.ts`.** `isOpen`, `lessonState` and `nextLesson` all take the full lesson list, because a family's plan may not include the planned lesson in between. Update every caller.
3. **Find the duplicate.** A page test still named the wrong lessons. The root cause: `LockedLesson` had its own copy of the "what does it wait for" logic. It now asks `lessonState`.
4. **Schema.** Factor the quick check's fields out so `check` screens and top-level checks share them. Add `steps`, `check` and `photo`, make the three fields optional, add the guard. Schema tests for each rule.
5. **Player.** `StepList` (shared with the scrolling page), the steps and check screens, the goal intro, paragraphs in learn text, and `ScreenPicture`, which picks the photo or the drawing. Tests with axe on every screen, both photo paths, and the check's research event names.
6. **Review pack and content tests** learn the new screens, so the clinician still sees every word.
7. **Re-split the lessons.** For each: move sentences onto screens, raise `version`, then run `pnpm content:versions`. Compare old and new strings. Add the short-screen test.
8. **Browser tests.** The demo walk goes screen by screen through 1b; the night, 200% text walk covers the five converted lessons and lists only written lessons as done.
9. **Docs:** ADR 0017, `docs/adding-a-lesson.md`, notes in chapters 10 and 13, this chapter.
10. **Review fixes.** Move each body onto screens, compare strings, raise versions, run `pnpm content:versions`; then add the schema rule and its tests (`packages/shared/test/content-schema.test.ts`). Fix Home's waiting message (`NextLessonCard`, `AfterLinks`) and the lesson-path test that expected the old words; add the every-answers test in `path.test.ts`. Give `PhotoSlot` a `caption` prop and draw a photo-only panel; test both, and check the new tests fail on the old code.

## 4. Build it yourself

- **A rule that reads through placeholders:** write a recursive function that returns what still blocks an item. For each prerequisite: skip it if done or already seen; if it is a placeholder, recurse into its own prerequisites; otherwise keep it. Pass a `Set` of seen IDs down so a loop ends.
- **A new screen type:** add a `z.strictObject` with `type: z.literal("...")` to the screen union, then a branch in the player, then a test that renders it and runs axe. Reuse an existing component when the shape matches; you get its accessibility for free.
- **Prove a content move changed no words:** parse both versions, collect every string a reader sees into a sorted list, and compare the lists.
- **Numbered lists across pages:** `<ol start="3">` plus `counter-reset: step 2` if your numbers are drawn with CSS counters.

## 5. Run it

Runs in: Git Bash (or any terminal), from the repo root

```bash
pnpm install
pnpm --filter @tummy/shared build
pnpm lint && pnpm typecheck
pnpm --filter @tummy/shared exec vitest run
pnpm --filter @tummy/web exec vitest run
pnpm --filter @tummy/web build && pnpm check:size
pnpm build:demo
pnpm --filter @tummy/web exec vite preview --port 4175
```

Open `http://127.0.0.1:4175`, answer Getting started, and finish 1a. Open 1b: it starts with "Goal", then short screens, numbered steps, and one quick check with no way on until you pick. Finish 1c, 3a and 2c, and 3b ("Different Ways to Do Tummy Time") opens. Before this change it stayed locked behind lessons not written yet.

## 6. What is not done

- The browser tests were updated but not run here; CI runs them.
- Not seen on a real phone or with a screen reader.
- 1a's try screen keeps 4 sentences and a care-team gap: it is one activity, so it cannot be split.
- Follow-up (done): 3b, 4a and 4e, the written lessons that open after the demo path, are now held to the same 4-sentence limit. 3b already met it. 4a's summary screen was split in two, the way 4b's was. 4e moved from one scrolling page onto screens, the way 1b was. The same string comparison matched for both files, and it is now a test: `packages/shared/test/lesson-words.test.ts` fingerprints the words of all 11 re-split lessons, taken from before any re-split, so a changed word fails CI.
- Home's waiting list reuses the lesson list's words. If the client wants a friendlier line there, that is new wording for Devin and the client.
- No photos yet. When they come, each needs its description in `photoAlt` and a line in `CREDITS.md`.

Written with AI assistance. Waiting for review by Devin Ferrell.

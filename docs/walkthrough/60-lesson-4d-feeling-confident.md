# Lesson 4d: when you do not feel confident

The client's lesson map has a lesson 4d, "When You Do Not Feel Confident Performing Tummy Time With Your Baby". Until now it was a planned file: a title, a goal, `planned: true` and no words, so the app showed it as "Coming soon". This chapter turns it into a written placeholder lesson, one screen at a time, following `docs/adding-a-lesson.md`. No code changed.

**Where this stands.** Branch for review. Every word is a placeholder: the app shows the "Draft" tag on it, and no clinician has read it. Checked by the content tests (schema, reading level, short screens, versions), the shared package tests, the web unit tests (with axe on the lesson path page), lint on the changed files and the type check. The browser tests run in CI. Not tried on a real phone.

## 1. What was built

| Piece | Where |
|---|---|
| The lesson: 10 screens (intro, four learn screens, a care-team gap, remember, quick check, try, finish) | `content/lessons/feeling-confident.md` |
| Version 2 -> 3, with its fingerprint and screen count recorded | `content/lesson-versions.json`, `packages/shared/src/content-index.generated.ts` (both written by `pnpm content:versions`) |
| The lesson is held to "about 3 sentences a screen", like the other open guided lessons | `apps/web/src/content/content.test.ts` (`SHORT_SCREEN_LESSONS`) |
| The lesson path count of written lessons goes from 8 to 9 | `apps/web/src/pages/lesson-path.test.tsx` |

What the caregiver sees, screen by screen:

1. **Intro.** Many caregivers feel unsure at first. That is normal.
2. **It is OK to feel unsure.** The safety line first (baby awake, always watched, on a firm, flat surface), then: feeling unsure does not mean you are doing it wrong.
3. **Start small.** A short try still counts. Every minute counts.
4. **Go back to the lessons.** You can open any lesson again. The lessons on a safe spot and on crying are good places to start.
5. **You are not alone.** Talk to your baby's care team. Ask them to show you how, and to watch you try.
6. **Care-team gap.** "CARE TEAM: what to tell a caregiver who is afraid of hurting their baby during tummy time."
7. **Remember.** Ask for help, with a note pointing to the "Baby crying?" button and the "When to call" card.
8. **Quick check.** You feel unsure. What can help? (Ask the care team to show you how.)
9. **Try.** Write down one thing that makes you feel unsure, and ask the care team about it.
10. **Finish.** You are learning, one try at a time.

## 2. Why this way

- **Feelings, not new medical steps.** This lesson is about the caregiver's confidence. Anything about the baby's body, positions, how long, or when to stop already lives in other lessons or must come from the clinicians. So the lesson points to those instead of saying it again: the safe spot lesson (3a), the crying lesson (4a), the "Baby crying?" coach and the When to call screen. Saying a safety rule twice in two wordings is how two versions drift apart.
- **One marked gap.** A caregiver who is afraid of hurting the baby needs an answer from the care team, not from us. That point is a `CARE TEAM:` gap, which the review pack marks in orange so the clinician fills it in.
- **Reuse words that are already in use.** "Baby awake, always watched, on a firm, flat surface", "Every minute counts" and "Talk to your baby's care team" are from the style guide. "Does not mean you are doing it wrong", "A short try still counts" and the "Baby crying?" note are from lesson 4a. "Ask them to show you how" is from lesson 4e. Reused words are easier for the clinician to check and keep the app speaking in one voice.
- **Same file, more settings.** The planned file already had the client's title, number (`code: 4d`), order and pathway. Writing the lesson means deleting `planned: true`, adding `screens` and raising `version`. The id stays the same, so nothing a phone already stores breaks, and no new stored field is needed. The try screen saves on the phone only, the same as every other try screen.
- **No `opensAfter`.** In the client's map, 4d waits for nothing. Adding a wait would be our guess, not her map.
- **Held to the short-screen rule.** 4d is open from the start, so it joins the list of guided lessons checked for "about 3 sentences and at most 1 question a screen". The first draft broke that rule on two screens, and the test caught both (section 3).
- **The count test changed because the app changed.** The lesson path page says "0 of N lessons done", counting written lessons only. 4d is now written, so N is 9, not 8. The test still checks the same thing.

## 3. Each step, in order

1. Read `docs/adding-a-lesson.md`, the style guide, and three short guided lessons (`when-to-begin.md`, `fit-it-into-your-day.md`, `when-baby-cries.md`).
2. In `content/lessons/feeling-confident.md`: old, `version: 2` and `planned: true` with no screens. New, `version: 3`, `minutes: 3`, no `planned`, and the 10 screens above.
3. Ran `pnpm content:versions`. It recorded version 3 and the new fingerprint, and added version 3 to the content index with its screen count and the quick check's two choices. Earlier versions stay in the index, so research events a phone still holds are not refused.
4. Added `feeling-confident` to `SHORT_SCREEN_LESSONS`. The test failed twice. First, the care-team screen had the "Baby crying?" line and the gap together: 5 sentences. The line moved to the remember screen's note. Then the remember screen had two panels and a two-sentence note. The test reads `"Baby crying?"` as its own sentence (it ends in a question mark), so that was 5 too. The "Start small" panel was dropped, since screen 3 already says it. The test then passed, with no change to the test's rules. An independent review then flagged the note's "When to call" sentence as new wording that called a bottom-bar tab a "card". It now reads "If you are worried, see When to call.", close to the app's own "Worried? See When to call" link. (The question form would have made two questions on one screen.) The care-team gap was also softened to "worried about doing tummy time wrong", so a tired parent is not alarmed by the placeholder.
5. Ran the web unit tests. The lesson path test expected "0 of 8 lessons done"; it is now "0 of 9" (and "2 of 9" after two lessons).

## 4. Build it yourself

- Pick another planned lesson, for example `content/lessons/physically-difficult.md` (4c). Copy the screens of a written lesson, delete `planned: true`, raise `version`, and run `pnpm content:versions`.
- Put a fifth sentence on one screen and run the content test. Read which screen it names.
- Forget to raise `version` and run `pnpm content:versions`. It refuses, and says why.

## 5. How to run it

Runs in: a terminal, in the repo folder

```bash
pnpm install --frozen-lockfile
pnpm build:shared
pnpm --filter @tummy/shared test
pnpm --filter @tummy/web test
pnpm typecheck
pnpm content:review-pack
```

Open `review-pack/teletummy-content-review.html` to see the lesson as the clinician will, with its care-team gap in orange. To see it in the app, run `pnpm --filter @tummy/web dev`, open the address it prints, and go to Lessons: 4d is now a lesson you can open, not "Coming soon".

## Words used in every chapter

| Word | Meaning |
|---|---|
| Repo | The project folder plus its full history, tracked by Git |
| Commit | One saved step in that history, with a message saying what changed |
| Branch | A separate line of work, so unfinished changes do not disturb the main copy |
| `main` | The branch that holds the accepted version |
| Pull request (PR) | A request to merge a branch into `main`, where the change is reviewed first |
| CI | Continuous integration: checks that run automatically on every pull request |
| ADR | Architecture decision record: one page on one big decision and why |
| Block | One unit of the build plan, with its own steps and checks |

Written with AI assistance; Devin reviews it with the pull request.

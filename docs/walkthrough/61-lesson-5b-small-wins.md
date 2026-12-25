# Lesson 5b: celebrating small wins and setting the next step

The client's lesson map has a lesson 5b, "Celebrating Small Wins and Setting the Next Step". Until now it was a planned file: a title, a goal, `planned: true` and no words, so the app showed it as "Coming soon". This chapter turns it into a written placeholder lesson, one screen at a time, the same way chapter 60 did for lesson 4d. No code changed.

**Where this stands.** Branch for review. Every word is a placeholder: the app shows the "Draft" tag on it, and no clinician has read it. Checked by the content tests (schema, reading level, short screens, versions), the shared package tests, the web unit tests (with axe on the lesson path page), lint on the changed files and the type check. The browser tests run in CI. Not tried on a real phone.

## 1. What was built

| Piece | Where |
|---|---|
| The lesson: 11 screens (intro, five learn screens, a care-team gap, remember, quick check, try, finish) | `content/lessons/small-wins.md` |
| Version 1 -> 2, with its fingerprint and screen count recorded | `content/lesson-versions.json`, `packages/shared/src/content-index.generated.ts` (both written by `pnpm content:versions`) |
| The lesson is held to "about 3 sentences a screen", like the other open guided lessons | `apps/web/src/content/content.test.ts` (`SHORT_SCREEN_LESSONS`) |
| The lesson path count of written lessons goes from 9 to 10 | `apps/web/src/pages/lesson-path.test.tsx` |

What the caregiver sees, screen by screen:

1. **Intro.** Look back at what went well. Then pick one small next step.
2. **Notice what went well.** The safety line first (baby awake, always watched, on a firm, flat surface), then: think about your last tummy time. What went well for you?
3. **Your effort counts.** You showed up and you tried. A short try still counts. Every minute counts.
4. **Pick one next step.** Choose one small thing to try next, for example a little tummy time after a diaper change or a bath.
5. **Share the good news.** Tell your family what went well. Family can take turns; whoever is with the baby stays right there.
6. **Care team.** Talk to your baby's care team about what your baby is ready for.
7. **Care-team gap.** "CARE TEAM: what a caregiver can notice and celebrate as their baby grows with tummy time."
8. **Remember.** Celebrate the try, with a note to log each try in the app.
9. **Quick check.** After a short try, what can you celebrate? (You tried, and a short try still counts.)
10. **Try.** Write down one thing that went well and one small thing to try next.
11. **Finish.** You are learning, one try at a time. Every minute counts.

## 2. Why this way

- **Praise the caregiver, not the baby's body.** The lesson celebrates what the caregiver did: showing up, trying, sharing the job. Anything about what a baby should be doing, how long, how often, or what is "normal" is a clinical claim, and could sound like a milestone or a comparison with other babies. Those words must come from the clinicians, so the lesson sends the caregiver to the care team and leaves one marked gap for them.
- **One marked gap.** What a caregiver can notice and celebrate as their baby grows is a `CARE TEAM:` gap, which the review pack marks in orange so the clinician fills it in. Lesson 5a, "What Progress Can Look Like", is not written yet; when it is, it may answer the same question, and the clinician can decide where the words live.
- **Reuse words that are already in use.** "Baby awake, always watched, on a firm, flat surface", "Every minute counts" and "Talk to your baby's care team" are from the style guide. "A short try still counts" is from lesson 4a. "Try a little after a diaper change or a bath.", "Other family members can take turns.", "Whoever is with your baby stays right there.", "Talk to your baby's care team about what your baby is ready for." and "Log each try in the app. You will see the minutes add up." are from lesson 4b. The finish line is from lesson 4d. The rest is plain encouragement with no health claim.
- **Same file, more settings.** The planned file already had the client's title, number (`code: 5b`), order, pathway and `opensAfter`. Writing the lesson means deleting `planned: true`, adding `minutes` and `screens`, and raising `version`. The id stays the same, so nothing a phone already stores breaks, and no new stored field is needed. The try screen saves on the phone only, the same as every other try screen.
- **`opensAfter` is left alone.** In the client's map, 5b waits for 5a, which is still planned. ADR 0017 says a planned lesson never blocks a written one: the app reads past it to what it waits for. 5a waits for 3c (also planned), and 3c waits for 3b, which is written. So 5b opens once 3b is done. It is not stuck, and the map did not need to change. When 5a is written, 5b waits for it, as the map says.
- **Held to the short-screen rule.** 5b opens after a written lesson, so it joins the list of guided lessons checked for "about 3 sentences and at most 1 question a screen". The first draft broke the shared package's "three sentences on a learn screen, the safety line aside" rule on one screen (section 3).
- **The count test changed because the app changed.** The lesson path page says "0 of N lessons done", counting written lessons only. 5b is now written and in the core pathway, so N is 10, not 9. The test still checks the same thing.

## 3. Each step, in order

1. Read `docs/adding-a-lesson.md`, the style guide, lesson 4d and its chapter (60), and lessons 4a and 4b for words to reuse.
2. Read `apps/web/src/plan/path.ts` and ADR 0017 to check how `opensAfter` treats a planned lesson. Traced the chain 5b -> 5a (planned) -> 3c (planned) -> 3b (written): 5b opens after 3b.
3. In `content/lessons/small-wins.md`: old, `version: 1` and `planned: true` with no screens. New, `version: 2`, `minutes: 3`, no `planned`, and the 11 screens above. A first draft had a time word in the quick check; it was taken out, since a lesson is read at any time.
4. Added `small-wins` to `SHORT_SCREEN_LESSONS`, and changed the lesson path counts to "0 of 10" and "2 of 10".
5. Ran `pnpm content:versions`, then the tests. The shared package test `short-learn-screens` failed: the "Share the good news" screen had four sentences besides the safety basics. "Show them what you learned." was dropped; the safety sentence stays. Because the words changed after version 2 was recorded, `pnpm content:versions` refused ("its words changed but its version is still 2"). Version 2 was never committed, so the two generated files were put back and the command run again, recording version 2 with the final words. The tests then passed, with no change to any test's rules.

## 4. Build it yourself

- Pick another planned lesson, for example `content/lessons/what-progress-looks-like.md` (5a). Copy the screens of a written lesson, delete `planned: true`, raise `version`, and run `pnpm content:versions`.
- Put a fourth sentence on a learn screen and run `pnpm --filter @tummy/shared test`. Read which screen it names.
- Change a word after running `pnpm content:versions`, then run it again. It refuses, and says why.
- In `apps/web/src/plan/path.ts`, follow `waitingFor` by hand for 5b and check that you also land on 3b.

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

Open `review-pack/teletummy-content-review.html` to see the lesson as the clinician will, with its care-team gap in orange. To see it in the app, run `pnpm --filter @tummy/web dev`, open the address it prints, and go to Lessons: 5b now says "Opens after Different Ways to Do Tummy Time" instead of "Coming soon".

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

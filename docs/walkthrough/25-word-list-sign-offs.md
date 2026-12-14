# Signing off words that live in the word list

Chapter 23 gave lessons and the "When to call" card a sign-off record that fails the build if approved words change. Two groups of words caregivers read were left out, because they live in the app's word list (`apps/web/src/strings/en.ts`) instead of a content file: the "Baby crying?" coach, and the lines every lesson shows. So were photo descriptions. This chapter closes those gaps. Read chapter 23 first. The decision is ADR 0019.

**Where this stands.** Shared, app and API unit tests, lint and types pass. `pnpm content:release-check` lists the two groups by their new file. No clinician has signed anything off; every item is still a placeholder.

## 1. What was built

| Change | Where |
|---|---|
| A file for the two groups' sign-off status, checked by a schema | `content/word-list-signoffs.json`; `wordListSignOffsSchema` in `packages/shared/src/content.ts` |
| One function that says which words each group's sign-off covers | `apps/web/src/content/word-list-items.ts` |
| The groups join the sign-off record as `word-list/baby-crying` and `word-list/every-lesson` | `approvalItems` in `scripts/content-approvals.mjs` |
| A lesson with a photo is fingerprinted with the photo's description | same function |
| The scripts read the word list itself | `scripts/word-list-input.mjs` |
| The release list names each unsigned group and its file | `releaseBlockers` in the same file |
| The review pack shows every covered word and each group's status | `apps/web/src/content/review-pack.ts` |
| The coach's draft notice and "Draft ideas" label go once the coach is signed off | `apps/web/src/pages/BabyCrying.tsx` |

## 2. Why this way

**One list of covered words, read by everyone.** A sign-off means "these exact words". If the fingerprint covered one set of words and the review pack showed another, a clinician could approve words they never saw. So `wordListWords` is the only place that says what a group covers. The fingerprint hashes what it returns. The review pack shows one row per string, and a test compares the rows with that list exactly, both ways. Checking the coach against the list found nine strings (the step counter, the breathing prompts, the buttons) that the pack did not show. The independent review then found six lesson-frame lines next to covered ones (the captions note, the planned-video label, the photo credit, the skip button and the two replies after "how did it go") that were in neither, and a second review found eight more (the try-it buttons and the check-in that asks about a saved activity) plus the line before the quiz. All are in both now. Headings, navigation, progress marks and quiz feedback stay out on purpose; the comment in `word-list-items.ts` says so.

**The words stay where the screen reads them.** The word list is typed and will be translated as a whole. Only the sign-off status moved into a JSON file, where the same schema rule as a lesson's applies: `approved` needs a name and a date.

**A description is part of the lesson that shows it.** A photo's description is what a screen reader says in place of the picture, so it is caregiver-facing words. The lesson names it (`photo.alt: chest-hold`); the words are in `photoAlt`. Adding the description to that lesson's fingerprint means editing it undoes the lesson's sign-off, which is the honest result. Lessons without photos keep their old fingerprint, so nothing already recorded moves.

**The scripts read the TypeScript word list directly.** Node 22 strips types and runs `.ts` files, so `content-versions.mjs` and `check-release.mjs` import the same `en` object the app shows. A copy of the words in JSON would drift.

## 3. Steps in order

1. Added `wordListSignOffsSchema` and `parseWordListSignOffsFile`, reusing the safety card's JSON parsing.
2. Added `content/word-list-signoffs.json` with both groups as placeholders.
3. Wrote `wordListWords(strings)`: the whole `babyCrying` group, and the every-lesson lines.
4. Extended `approvalItems(lessons, card, wordList)`: one item per group after the card, and photo descriptions in a lesson's fingerprint. Without `wordList`, behaviour is unchanged.
5. Changed `releaseBlockers` to list a group until its status is `approved`.
6. Wrote `loadWordList` and passed its result through `content-versions.mjs` and `check-release.mjs`.
7. Added the missing coach rows to the review pack, and each group's sign-off file and status.
8. Hid the coach's draft notice and draft-ideas label once `baby-crying` is approved.
9. Tests: the schema; items, fingerprints, `SIGN_OFF` and the release list; the review pack's rows against the covered words, both ways; the real files; the draft labels both ways. Each was checked by breaking the code it guards and watching it fail.

## 4. Build it yourself

- Start from `approvalItems` in chapter 23. Add an optional third argument and append items; keep the two-argument call working so older tests still describe the old behaviour.
- To find photos anywhere in a lesson, walk the parsed object and collect every `photo.alt`. Sort the names so the fingerprint does not depend on screen order.
- Write the coverage test before trusting the pack: flatten the group to its strings, read the section's rows, and compare the two lists exactly. A substring check against the whole section can pass on a short word like "Done" that appears in another row.

## 5. Run it

```bash
pnpm build:shared
pnpm content:release-check          # lists both groups until they are signed off
pnpm content:versions               # writes nothing new while everything is a placeholder
cd apps/web && npx vitest run tooling src/content src/pages/BabyCrying.signoff.test.tsx
```

To record a sign-off once a clinician has given one: set the group to `approved` with `approvedBy` and `approvedOn` in `content/word-list-signoffs.json`, then `SIGN_OFF=word-list/baby-crying pnpm content:versions`.

## 6. What is not done

- An approved lesson hides its draft label even while the every-lesson lines are unsigned. The release check still lists them, so a final release cannot pass that way.
- Photo, video and caption files themselves are not fingerprinted. None exist yet.
- Which lesson-frame lines count is a written judgment. No test can see the screens, so a new frame sentence has to be added to the group by hand.
- No clinician sign-off exists for anything; the process for a clinician's changes is still open (chapter 23).

Written with AI assistance. Waiting for review by Devin Ferrell.

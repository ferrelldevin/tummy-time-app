# Session log and the demo lesson path

This chapter covers steps 3 and 4 of the Dec 8 recentered plan: the timer doubling as a plain session log, and a short path of five linked lessons with one gate and one choice. Read it with the code open. Section 5 tells you how to run it.

**Where this stands.** Built on branch `claude/project-thread-wkp2bi`, in a draft pull request for Devin's review. Checked by unit tests and by the demo browser tests at two phone sizes, day and night, at 200% text. Not yet checked on a real phone or with a screen reader by a person. Every lesson word is a placeholder: the team wrote it to the style guide, and no clinician has read it.

## 1. What was built

| Piece | Where | Has it run? |
|---|---|---|
| Sessions per day, counted from the log | `apps/web/src/log/week.ts` (`sessions` on each day) | Yes: unit test |
| "2 sessions, 6 minutes 30 seconds in all" under each day | `apps/web/src/pages/log/LogPage.tsx`, `log/format.ts` (`dayTotalText`) | Yes: unit test with axe |
| Today's sessions and minutes on Home; sessions in the week line | `pages/log/TodayCard.tsx`, `pages/log/WeekChart.tsx` | Yes: unit test with axe |
| `opensAfter` and `branch` in the lesson schema | `packages/shared/src/content.ts` | Yes: schema tests |
| The check across all lesson files (no missing IDs, no lesson that can never open) | `packages/shared/src/lesson-files.ts` (`checkLessonOrder`) | Yes: index tests |
| Open, locked, "Pick one", "Extra"; progress; next lesson | `apps/web/src/plan/path.ts` | Yes: unit tests |
| Locked rows in the lists, the locked lesson screen | `components/LessonRow.tsx`, `pages/LockedLesson.tsx` | Yes: unit tests and demo browser tests |
| Four new guided lessons, one converted | `content/lessons/when-and-how-long.md`, `positions-to-try.md`, `when-baby-cries.md`, `fit-it-into-your-day.md` | Yes: content test, and a browser test walks every screen |
| Lesson 1a picture sort cut from 5 pictures to 3 | `content/lessons/what-counts-as-tummy-time.md` | Yes |
| Decision record, lesson guide | `docs/adr/0013-lesson-order.md`, `docs/adding-a-lesson.md` | Text |

The path, as the Dec 8 build plan inferred it:

```
What Is Tummy Time?  (always open: the gate)
        |
When and how long
        |
   +----+-----------------+
   |                      |
Positions to try   When your baby fusses     (pick one: the branch)
   |                      |
   +----------+-----------+
              |
   Fitting it into the day                   (either one opens it)

Your baby's corrected age opens after the gate too, for babies born early.
```

## 2. Why this way

**Count, don't store.** A session is one log entry. The number of sessions in a day is how many entries fall on that day, so the code counts them when it draws the screen. Nothing new goes into the database or the phone, so `docs/data-map.md` did not change. Storing a count would mean keeping two things in step forever.

**One rule for both shapes.** `opensAfter` means "open once ANY ONE of these is done". A straight line lists one lesson. The end of a choice lists both sides. If it meant "all of", the end of a choice would need a second, special rule.

**The order lives in the lesson files.** ADR 0006 says lessons are files, not code. When the client's dependency spreadsheet arrives, changing the path is editing `opensAfter`, `branch` and `order`. No programmer needed.

**A broken path fails loudly.** A typo in `opensAfter` would lock a lesson forever, and a family would never know why. So the index checks every file together: each ID must exist, and a small loop "opens" lessons round by round from the always-open ones. Anything still closed at the end can never open, and is reported in `pnpm test`.

**Show what is locked.** The client liked the lesson map as a journey. A locked lesson stays in the list, says "Opens after ...", and is not a link (a link that leads nowhere is a trap for screen reader users). If someone opens one by its address anyway, they get a screen that says what opens it and links there, not an error.

**At a choice, suggest the side that fits.** The Getting started answers already make pathway tags (`plan/pathways.ts`). At a branch, the lesson whose tags match more of them wins. A family who said "my baby cries" is pointed at the crying lesson; everyone else at the first one.

**Leave the look alone.** Muhammad leads the design pass. This work adds plain structure (a dashed border, a lock icon, two small tags) with existing design tokens, so his pass can restyle it without untangling logic.

## 3. The steps, in order

1. Merged the stack (pull request #1) into `main` once every check was green, as Devin approved.
2. Session log: `sessions` on each day in `week.ts`, its test first. Then the words (`en.ts`: `sessionOne`, `sessionsMany`, `dayTotal`), the format helpers, and the three screens. Unit tests for the log page and for Home.
3. Schema: `opensAfter` and `branch`, plus the "cannot wait for itself" rule. Tests.
4. Index check: missing IDs and lessons that can never open. Tests with tiny made-up lessons.
5. `plan/path.ts`: `isOpen`, `lessonState`, `progress`, `nextLesson`. Tests on a made-up path with the same shape as the real one.
6. Screens: `LessonRow` takes a state, the lists pass it, `LockedLesson` for a locked address, Home's next-lesson card and "Next lesson" at the end of a lesson use `nextLesson`.
7. Content: wrote the four guided lessons to the client's screen pattern (about 3 sentences a screen), converted "When your baby fusses" to screens, cut lesson 1a's sort to 3 pictures, moved the overlapping scrolling lessons out of the core plan, raised every changed lesson's version and ran `pnpm content:versions`.
8. Browser tests: updated the demo click path, and added one that opens every screen of the four new lessons at 200% text in the night theme with axe.
9. Docs: ADR 0013, the lesson guide, this chapter.

## 4. Build it yourself

To add a lesson to the path, say "Tummy time with twins" after "When and how long":

1. Copy `content/lessons/when-and-how-long.md` to `content/lessons/twins.md`. Change `id: twins`, the title, goal and screens. Keep `status: placeholder`.
2. Add `opensAfter:` with `- when-and-how-long`, and an `order` number for where it sits in the list.
3. Run `pnpm content:versions` to record its version, then `pnpm test`. If you mistype the ID in `opensAfter`, the test names the file and says no lesson is called that.
4. To make it a third side of the choice, give it `branch: after-short-tries` and add `- twins` to `opensAfter` in `fit-it-into-your-day.md`.

To see how "can never open" is found, read `checkLessonOrder` in `packages/shared/src/lesson-files.ts`. It is a fixed-point loop: keep opening lessons until a full pass opens nothing new. It is the same idea as finding which nodes of a graph can be reached from a starting set.

## 5. Open it and follow along

Runs in: a terminal, in the repo folder

```bash
pnpm install
pnpm build:demo
DEMO=1 pnpm --filter @tummy/web exec vite preview --port 4175
```

Open `http://127.0.0.1:4175`. Go to Lessons: only "What Is Tummy Time?" is a link; the path lessons below it say what opens them. Finish it, and "When and how long" opens. Finish that, and both sides of the choice say "Pick one". Sign in with the sample family on About, then open Log: each day says how many sessions it had.

The tests:

```bash
pnpm --filter @tummy/shared test                                   # schema and index rules
pnpm --filter @tummy/web exec vitest run src/plan src/pages/lesson-path src/pages/log
pnpm test:e2e:demo                                                  # browser, two phone sizes
```

## 6. What is still not proven

- **The path is inferred.** The client's dependency spreadsheet replaces it. Every lesson word is a placeholder for Sonia's review; the medical specifics (how long, how often, which positions fit, when crying is a reason to call) are left as "Ask your care team" gaps.
- **Setup questions.** The app already asks Getting started on Home, not inside Lesson 1, so the Dec 8 call's "move them off Lesson 1" was already true here. Two things from the build plan are not built: saving the answers part way, and asking caregiver role and language. Role and language would be new stored fields, so they need a data map change and Devin's OK first.
- **Signed out, the log saves nothing.** The build plan's app structure says the timer and log work signed out. Keeping signed-out sessions would be a new stored row on the phone, so it also waits for a data map change.
- **A person on a real phone.** VoiceOver and TalkBack have not been run on the locked rows or the new lessons (issue #20).

Written with AI assistance. Waiting for review by Devin Ferrell.

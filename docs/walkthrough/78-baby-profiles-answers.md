# Baby profiles, part 4, second half: each baby's own answers

The four "Getting started" questions pick the lessons and give the corrected age. Until now a phone kept one set of answers. With baby profiles, twins can be the same age while a sibling is older, and a baby on oxygen needs a lesson the other does not. This part keeps the answers once per baby, on the phone only, with the week they were given so the age moves on by itself.

**Where this stands.** Draft pull request on top of part 4's first half (PR 164). Checked with the web unit tests (new ones for the store, the plan, the age math and the screens), types, lint and formatting. Not tried on a real phone.

## 1. What was built

| Item | Where |
|---|---|
| Each baby's answers and their week, kept on this phone; the week math | `apps/web/src/plan/store.ts` (`babyAnswers`, `profileWeek`, `weekOf`, `weeksSince`) |
| The corrected age moves on by the weeks since the answers | `plan/corrected-age.ts`, `plan/format.ts` (their own tests) |
| One lesson plan for every baby | `plan/pathways.ts` (`planForAll`) |
| "Getting started for Bear" and "Same age and just as early?" | `pages/start/GettingStarted.tsx`, `plan/start-for.ts` |
| Add a baby opens it when another baby has answers | `pages/babies/BabyLook.tsx` |
| Your plan: one age line per baby | `pages/start/PlanAges.tsx`, `pages/start/YourPlan.tsx` |
| Home: "Whose are your Getting started answers?" and "Is Fox still 2 to 4 months?" | `pages/home/AnswersCard.tsx` |
| Keeping the answers in step with the family's babies | `babies/useAnswersHousekeeping.ts` |

## 2. Why this way

**Answers stay on the phone.** They include oxygen and feeding tubes, and the app promises "Your answers stay on this phone." So each phone answers for itself, and the server never sees them (ADR 0026, the data map's `tummy-plan` row).

**A week, not a date.** "2 to 4 months" is true the day it is given and wrong a month later. Keeping the Monday of the week the answers were given is enough to move the age on, and says less than a date.

**One plan covers every baby.** A lesson that fits any baby is in the plan. If one baby has oxygen, that lesson never drops out because another baby is picked. Lessons are done once per grown-up.

**Twins answer 2 questions, not 4.** When another baby already has answers, "Getting started" first asks "Is Bear the same age as Fox, and born just as early?" Yes copies those two answers and Fox's week, so the two ages move on together.

**Old answers find their baby.** A family with one baby takes the phone's answers with nothing to ask. With two or more, the phone cannot guess, so Home asks once whose they are, and "A new baby" opens Add a baby, which takes them. This is the "joining a family" case: a parent who answered on their own phone and then used the family code. Answers kept before the week was, get one "Is Fox still 2 to 4 months?".

**Router state carries the baby, never storage.** "Getting started" needs to know which baby, and its word for the title. Add a baby and Your plan pass both in the router's state. `readStartFor` takes only a baby ID and one of the app's own icon words, so nothing else can reach the screen that way.

## 3. The steps, in order

### 3.1 The store

Old (`plan/store.ts`):

```ts
export interface PlanState {
  profile: Profile | null;
  done: string[];
  …
}
```

New:

```ts
export interface BabyAnswers {
  profile: Profile;
  week: string | null; // "2026-12-28", the Monday; null for answers from before
}

export interface PlanState {
  profile: Profile | null; // this phone's own answers, no baby yet
  profileWeek: string | null;
  babyAnswers: Record<string, BabyAnswers>;
  …
}
```

Reading is strict: `readProfile` keeps only the app's own choices and `readBabyAnswers` only well-formed IDs, so an old or hand-edited value cannot break a screen. New actions: `saveBabyAnswers`, `giveAnswersTo`, `confirmAnswers`, `keepAnswersFor`. Selectors: `allAnswers` (for the plan) and `currentAnswers` (the picked baby's, else the phone's own).

### 3.2 The age moves on

Old (`plan/corrected-age.ts`):

```ts
export function correctedAge(age: AgeChoice, born: BornChoice): CorrectedAge {
  …
  const [ageMin, ageMax] = AGE_WEEKS[age];
```

New:

```ts
export function correctedAge(age: AgeChoice, born: BornChoice, weeksSince = 0): CorrectedAge {
  …
  const since = Math.max(0, Math.floor(weeksSince));
  const ageMin = AGE_WEEKS[age][0] + since;
  const ageMax = AGE_WEEKS[age][1] + since;
```

The corrected-age tests gain one that moves a baby past the due date as the weeks go by.

### 3.3 One plan

New (`plan/pathways.ts`): `planForAll(profiles, lessons)` joins every baby's tags, and moves the crying lesson up when any baby cries. `planFor(profile)` is now `planForAll([profile])`. Home, Lessons, Your plan and a lesson's "Next" call `planForAll(allAnswers(state), lessons)`.

### 3.4 "Same age and just as early?"

`GettingStarted` reads `readStartFor(location.state)`. With another baby's answers it starts at step 0, the question. Yes sets the age and how early from that baby, and jumps to question 3, shown as "Question 1 of 2". Finish saves `saveBabyAnswers(baby, answers, otherBabysWeek)`.

### 3.5 Keeping it in step

`useAnswersHousekeeping(known, all)` runs with the header's baby button, once the babies are known. It drops a deleted baby's answers, gives the phone's own answers to the family's only baby, and keeps `pickedBabyId` on the baby the screens show, so Home's age line, which reads only the plan, agrees with them.

## 3.6 What the independent review found, and the fixes

A reviewer who did not write the code read the change. Each fix is at the cause, with a test.

| Finding | Cause | Fix |
|---|---|---|
| Changing one answer made the baby younger again | Every save stamped this week | Keep the saved week when the age and how early are unchanged |
| A server with no babies would wipe every baby's answers | Pruning ran on an empty list | `keepAnswersFor([])` does nothing; a baby deleted on this phone goes by `forgetAnswers` |
| Answers could land on another baby | The target was worked out on every render | Fixed once, when the screen opens (`useState(() => …)`) |
| "Use for this baby" could replace a baby's answers | The picker offered every baby | Only babies with no answers; else "Remove these answers" |
| The study event counted babies | One event per baby's save | One event for the whole plan, only when it changes |
| Focus dropped to the page body | The card and its button went together | Focus moves to the screen's heading; the status line is always drawn |

A second review found one medium problem: a family whose last baby was deleted on another phone sends an empty list, which the first fix could not tell from a rollback. The root fix is in the sync: a 404 now leaves the babies "not known" (`forgetBabies`), and only a real list, even an empty one, prunes answers. With no baby showing, no baby stays picked. It also asked for Undo in place of a red Remove, for the age line to never show unassigned answers as the picked baby's, and for the baby code to load only when signed in.

Old (`GettingStarted.tsx`, the save):

```ts
planStore.saveBabyAnswers(target, { age, born, topics, going }, copied && like ? like.week : undefined);
```

New:

```ts
const sameAge = saved?.age === age && saved.born === born;
const week = copied && like?.week ? like.week : sameAge && savedWeek ? savedWeek : weekOf(now);
planStore.saveBabyAnswers(target, { age, born, topics, going }, week);
```

## 4. Build it yourself

1. Decide where data lives before the screens: here, the phone only.
2. Keep a little extra so a value can stay true (the week), and nothing more (not a date).
3. Make the common case need no question (one baby), and ask once for the rest.
4. Pass context to a screen in router state, and check it like any input.

## 5. Run it

```bash
pnpm build:shared
cd apps/web && npx vitest run src/plan src/babies
```

Written with AI assistance and reviewed by Devin Ferrell.

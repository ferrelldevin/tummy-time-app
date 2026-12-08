# Research events: a spine that records nothing until it may

This chapter explains Block 10: the one way the app records research events, how it stays switched off, and how each part was tested. Read it with the code open. Section 5 tells you how to run it.

**Where this stands.** Built on branch `block-10-events`. Checked by unit tests, API tests against a real PostgreSQL database, and browser tests against the real API. The event list is a draft until the client confirms the requirements trace. **Nothing is recorded anywhere today:** no caregiver can consent yet (that is Block 15), and the server switch is off.

## 1. What was built

| Piece | Where | Has it run? |
|---|---|---|
| The event list: names, fields, allowed values | `packages/shared/src/events.ts` | Yes: 33 tests, including names and sentences tried in every field |
| Lesson content versions and their lock file | `version:` in each lesson, `content/lesson-versions.json`, `scripts/content-versions.mjs` | Yes: a test fails if a lesson changes without a new version (seen failing, then passing) |
| The server switch | `apps/api/src/study/config.ts` | Yes: off unless both settings are given |
| Two routes | `apps/api/src/study/routes.ts` | Yes: off answers 404; on stores, ignores repeats, refuses other accounts |
| Two tables, through the one account door | `apps/api/src/db/schema.ts`, `apps/api/src/db/account-scope.ts`, migration `0001_study_tables.sql` | Yes: the data map test checks every column |
| The phone recorder and outbox | `apps/web/src/study/` | Yes: unit tests, and a browser walk that proves nothing is sent while off |
| One line in each screen that exists | `GuidedLesson.tsx`, `LessonView.tsx`, `ActivityCheckIn.tsx`, `QuickCheck.tsx`, `LessonVideo.tsx`, `GettingStarted.tsx`, `log/engine.ts`, `study/visits.ts` | Yes |
| ASVS 5.0.0 checklist, threat model rows, runbook section | `docs/security-review-stage-b.md`, `docs/threat-model.md` (32 to 36), `docs/runbook.md` section 25 | Text |

## 2. Why this way

**Build the pipe before the screens that use it.** If each screen invents its own record later, names drift ("lessonDone", "lesson_finished") and early use is lost. One list, in the shared package, means the phone, the API and the database all refuse the same things. See ADR 0012.

**Off has three locks.** Each one alone is enough:

1. The phone records nothing unless a caregiver here has consented. `currentParticipantId()` answers null until Block 15, so today the phone does not even ask the server.
2. The server switch needs `STUDY_ENABLED=true` **and** an IRB approval reference. The production compose file does not pass either, so turning it on is a reviewed change, not a typo in a settings file.
3. While off, `POST /api/study/events` writes nothing. A signed-in phone with a well-formed batch gets 404, as if the route did not exist; a request with no session or a broken envelope is refused earlier, with 401 or 400.

**No free text, by construction.** Every field is a fixed choice, a number, a UUID or a "slug" (lowercase words joined by dashes). A name with a space, a sentence or a date cannot pass the shared schema, the API (strict schemas also refuse unknown fields) or the database's own check. A one-word lowercase name would still fit a slug's shape, so the server also checks each event against an index generated from the lesson files (`studyContentIndex`): the lesson and version must exist, the check, picture and choice positions must be ones that version has, and tags must be on a fixed list. Every version a lesson has had stays in the index, because a phone may still hold events for an older one.

**Content versions, so results can be read.** If a lesson's words change halfway through a study, answers before and after are not comparable. Each event carries the lesson's `version`, and a fingerprint lock makes forgetting to raise it a failing test, not a silent mistake. The script refuses to record a change without a new version, so it cannot be used to "fix" the test.

**Each event on its own.** The server checks every event separately and counts the ones it refuses, so one event from a newer phone (during a deploy, say) cannot cost the other 24 in its batch. It also refuses an event from before the caregiver consented.

**Answers by place, not by words.** A quick-check or picture-sort answer is recorded as `choice-1`, `choice-2` and so on, the order the choices are shown in the lesson file, never the words on the button. That way an answer means the same in English and Spanish, and a reworded label does not change the data. Changing an answer records it again; the last one is the final answer.

**What an event means.** `lesson_start` means the lesson was opened (opening it again records it again). In development, React's StrictMode runs effects twice, so a development build records some events twice; only production builds may ever point at the study database.

**An outbox, like the log.** Phones go offline. Each event gets a random ID on the phone, waits in its own IndexedDB database, and is sent in batches of 25 with growing waits. New taps while it waits do not cut the wait short; coming back online does. The server stores each ID once, so resending is safe. If the server says the study is now off, the phone deletes what it holds instead of sending it later.

**Never break a screen.** `recordEvent()` returns at once and swallows its own errors. A lost event is a gap in research data; a crashed lesson is a caregiver who gives up.

**Caregivers pick themselves.** Two caregivers can share one family code. At consent (Block 15) each taps who they are, which makes one participant row per caregiver inside the family account. Events carry that ID. Devin chose this on 4 Dec 2026.

## 3. The steps, in order

1. Wrote the card at full detail and got Devin's approval (`docs/build-plan.md`, Block 10).
2. Shared event schemas, then tests that try free text in every string field of every event.
3. `version:` on every lesson, the lock file and script, then a test, seen failing on purpose.
4. Tables in the schema, `drizzle-kit generate --name study_tables`, read the SQL, then the data map rows moved up so the data map test checks them.
5. The study methods in `account-scope.ts` (the only file allowed to touch the tables), the switch, the routes, then API tests while off and while on.
6. The phone: outbox, recorder, participant stub, visits; unit tests with a fake outbox and sender, and with the real IndexedDB outbox.
7. One line in each screen. A test walks a whole guided lesson both ways: off records nothing; on records thirteen events in order. Another checks the check-in while off.
8. Browser tests against the real API: walking a guided lesson, a scrolling lesson, Getting started, and saving a tummy time send nothing to `/api/study` and make no outbox.
9. An independent review found four things to fix (the account-door test did not cover the new tables, one bad event dropped its whole batch, events from before consent were accepted, and answers were recorded by their words). All four are fixed, each with a test.
10. Security review section, threat model rows, runbook section, this chapter.

Two problems were met and fixed at the root:

- A full batch of 50 of the largest events was bigger than the API's 16 KB body limit. Seen as a 413 in a test that sends the largest possible batch; fixed by sending 25 at a time, not by raising the limit.
- `scripts/check-precache.mjs` looked for the minifier's one-letter name (`e.NavigationRoute`). New chunks changed the letter to `s` and the check failed while the service worker was correct. The check now accepts any name. It still fails if the route or the update rule is wrong.

## 4. Build it yourself

1. In `packages/shared`, write one Zod `strictObject` per event with `z.literal` for its `type`, and join them with `z.discriminatedUnion("type", [...])`. For the wire format, `.extend()` each with `id`, `participantId` and `phoneTime`. (A `z.intersection` of two strict objects refuses everything, because each refuses the other's fields.)
2. For each string field, write a test that puts "Baby Emma" in it and expects a refusal.
3. In the API, add the tables, generate the migration, and expose them only through your account-scope module.
4. Make the switch a pure function of the environment, with a test for each combination.
5. On the phone, keep the gates in order (demo, consent, server status), so the cheapest check that says "no" runs first and the server is never asked when it does not need to be.

## 5. Open it and follow along

```
pnpm install
pnpm build:shared
pnpm test                      # unit, API (needs the database in .env) and web tests
pnpm --filter @tummy/web exec vitest run src/study src/pages/GuidedLesson.test.tsx
pnpm --filter @tummy/api exec vitest run test/study
pnpm content:versions          # after you change a lesson and raise its version
```

Run in: a terminal at the repo root (Git Bash or PowerShell on Windows). To see the events a lesson would record, read the test "while on, with consent, the lesson records the events in order" in `apps/web/src/pages/GuidedLesson.test.tsx`.

## 6. What is still not proven

- The event list is ours until the client confirms it, and her team still has to agree which research question each event answers.
- Refused events are not audit-logged (open item B).
- Nothing here has run with the study on outside tests, and it must not until the IRB approves.
- Retention, withdrawal and export of study data wait for Block 15 and the IRB.

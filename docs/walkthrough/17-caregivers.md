# Who is using the family code

This chapter covers ADR 0015: what happens when a grandparent, a sitter or the other parent signs in with the family code. They are told it is a shared family log, they say who they are, they get a short start, and every tummy time they save says who saved it. The owner can see who is logging and open any entry. Read ADR 0014 and chapters 15 and 16 first: this builds on the owner, helper and family roles. Section 5 tells you how to run it.

**Where this stands.** Built in a branch on top of the ADR's own pull request, and unmerged until Devin approves storing a first name or nickname on the server. Checked by API tests against a real Postgres database, by unit tests with axe on every new screen, and by tests of the demo's pretend server. The browser tests were updated for the new first screen but not run, because no browser could be installed where this was built. Not yet checked on a real phone or with a screen reader by a person.

## 1. What was built

| Screen | Address | Who sees it | What it does |
|---|---|---|---|
| Who is using this phone? | Shown in place of the Log, Add a time or the timer | Anyone signed in with the family code who has not said who they are on this phone | A helper first reads that this is a shared family log with limited rights. Then: pick your name, or "I'm new here" with a first name or nickname and who you are to the baby |
| The basics | `/new-caregiver/basics` | Someone new, right after | The safety lines from the style guide, word for word, with the draft label, and links to two lessons and When to call. "Skip for now" is always there |
| How to log | `/new-caregiver/how-to-log` | Next | Four short steps. Done marks the basics as finished |
| An entry | `/log/entries/:id` | Everyone in the family | When it started, how long, and who logged it |
| Who is logging | `/account/who-is-logging` | The owner, or anyone in a family with no owner | One card per person: name, who they are to the baby, basics done or not, tummy times in the last 7 days, the last one |
| One person's times | `/account/who-is-logging/:id` | The same | That person's entries, each one opening on its own screen |
| Change who is using this phone | `/account/who-is-using` | Code phones | The same screen, to switch person |

On the server:

| Piece | Where |
|---|---|
| Limits and request shapes (40 characters, 20 helpers plus the owner, the fixed relationship list) | `packages/shared/src/caregivers.ts` |
| The `caregivers` table, `sessions.caregiver_id`, `tummy_logs.caregiver_id` | `apps/api/src/db/schema.ts`, migration `0003_caregivers` |
| List, add yourself, pick yourself, basics done | `apps/api/src/caregivers/routes.ts` |
| Tagging each entry on first save | the log routes, from the session |

On the phone:

| Piece | Where |
|---|---|
| The screens | `apps/web/src/pages/caregivers/` |
| The gate that shows the first screen | `apps/web/src/pages/caregivers/CaregiverGate.tsx` |
| Calls, the name helpers, the tips hook | `apps/web/src/caregivers/caregivers.ts` |
| Who is using this phone, kept in memory | `apps/web/src/session.tsx` |
| Every new sentence | `apps/web/src/strings/en.ts` (`caregivers.*`) |
| The demo's copy of the rules, and two sample caregivers | `apps/web/src/demo/demo-server.ts`, `sample-data.ts` |

## 2. Why this way

- **The server tags the entry, not the phone.** The phone never sends who logged something; the request schema refuses a `caregiverId` field. The server reads it from the session on the first save and never changes it after. If the phone could send it, a bug or a curious helper could put an entry under someone else's name.
- **A first name, not a full name.** The client asked for no personal information. A role alone ("Grandparent") cannot tell two grandparents apart, so the screen asks for a first name or nickname and says not to use a full name. 40 characters at most, and characters that can disguise text (like right-to-left marks) are refused. The zero-width joiner and non-joiner are allowed, because names in Persian and Indic scripts need them.
- **Fixed choices for "who are you to the baby".** Free text invites things we should not store. The six choices are the same list the study consent screen will use, read from one place, so they cannot drift apart.
- **The owner is never on the pick list for a code phone.** Otherwise anyone with the code could log as the owner. The server checks this; the screen just does not offer it.
- **Skip is always there.** Someone holding a crying baby needs the timer now, not a lesson. The log shows "Finish the basics" until they do, and the owner sees who has.
- **Offline never blocks.** The first screen waits until the server has confirmed the session. Before that, or with no signal, the log works as before.
- **Names live in memory only.** The phone's database keeps each entry's caregiver ID. Names are fetched from the server and forgotten when the app closes, so a lost phone holds fewer names.
- **No comparing people.** The owner's view lists people in the order they joined, with their own numbers only. There is no ranking and no "works better". The tips hook, `tipsFor(caregiver)`, takes one person and answers nothing for now. Using these tags to compare caregivers would be research on people, and that waits for the IRB like every study field.

## 3. Each step, in order

1. **The record and the data map first.** ADR 0015 and the data map rows went up in their own pull request, because a new stored field needs Devin's OK before it is built.
2. **Shared limits.** `caregivers.ts` in the shared package: the 40 and 20 limits, the name check, and the Zod schemas for every request and answer. The log entry and `/api/me` schemas gain `caregiverId` and `caregiver`.
3. **The database.** A `caregivers` table and two new columns, in one migration. Every query goes through the account scope, so a family only ever sees its own caregivers.
4. **The routes,** each with tests: list (a helper in a family with an owner is told who had the basics for their own row only, because that is the owner's view), add yourself (a helper is refused past 20 helpers; the owner's own row never counts, so a full family cannot lock the owner out), pick yourself (refused for the owner row and for another family's ID), basics done (refused before you have said who you are). Making a family owned moves this phone's caregiver onto the owner's sign-in, and any other code phone that had picked that person lets go of it and is asked again: a code session can never be the owner's row.
5. **Tag on first save.** The log's save route sets `caregiver_id` from the session only when the row is new. A test saves, edits, and checks that the tag did not move; another sends a forged ID and gets a 400.
6. **The phone's session.** `session.tsx` keeps `caregiver` from `/api/me`, and tells the log engine which caregiver is using the phone, so an entry saved offline shows the right name before it syncs.
7. **The screens,** with the same form pattern as chapter 4: words for each problem, a summary at the top, focus on the first problem. Then the gate, the short start, the "By {name}" line on the log, the entry screen and the owner's view.
8. **The demo's pretend server** learns the same rules, and the sample week is split between two made-up caregivers so the names show.
9. **Tests and docs.** The demo flow test now walks a helper from the code through the new screens to the log. The browser specs answer the new first screen through one helper in `e2e/caregiver-helpers.ts`.

## 4. Build it yourself

To add a seventh choice to "who are you to the baby" (say "Foster parent", once the client asks):

1. Add `"foster-parent"` to `relationshipChoices` in `packages/shared`. The study consent list and the caregiver list both read it.
2. Change the database check in a new migration, and the data map rows for `relationship` in both tables, with Devin's OK.
3. Add the words in `caregivers.relationships` in `strings/en.ts`. The type checker tells you if you forget.

To see the rule that a helper cannot be the owner, open `apps/web/src/demo/demo-server.test.ts` and find "an owner gets one row". It signs in as the owner, then as a helper, and checks that picking the owner's ID answers 404. Change the server's check and watch it fail.

## 5. Open it and follow along

Runs in: a terminal, in the repo folder

```bash
pnpm install
pnpm build:demo
DEMO=1 pnpm --filter @tummy/web exec vite preview --port 4175
```

Open `http://127.0.0.1:4175`, tap Log, then "Sign in with a family code" with `DEMQ 2345 TEST` and PIN `246810`.

1. **Someone new.** Tap "I'm new here", type a made-up name, pick Sitter or other caregiver, and Continue. Read The basics and How to log, then Done. Save a tummy time: it says "By" your name.
2. **Someone who has been here before.** Account, "Change who is using this phone", pick Nana. The log now shows entries by Jordan and Nana.
3. **The owner's view.** Account, "Who is logging". Tap a name to see that person's times, then tap a time to open it.

The tests:

```bash
pnpm --filter @tummy/api exec vitest run test/caregivers
pnpm --filter @tummy/web exec vitest run src/pages/caregivers src/demo
```

The API tests need the local Postgres from chapter 3.

## 6. What is still not proven

- **The browser tests.** Updated, not run here.
- **Devin's OK.** A first name on the server is a new stored field. Nothing merges until he says yes.
- **Renaming or removing a caregiver.** Not built. The owner cannot yet fix a typo in someone's name.
- **Tips for each caregiver.** Only the empty hook. Real tips need rules written with the client's clinicians.
- **Research use.** Off until the IRB rules.
- **A person on a real phone.** VoiceOver and TalkBack have not been run on the new screens, and the short start has not been read by a caregiver.

Written with AI assistance. Waiting for review by Devin Ferrell.

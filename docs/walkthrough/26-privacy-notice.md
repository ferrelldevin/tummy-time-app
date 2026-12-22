# A plain-language privacy page from the data map

Block 17 step 5 asks for a privacy notice that families can read, written from the data map, for the client's approval. This chapter adds a "Your privacy" screen, links it from About and the account screen, and adds a test that fails when the data map gains a table or a phone storage place the screen does not mention.

**Where this stands.** A draft. The screen says so at the top, and its "Questions" line is a marked gap until the study team names who families contact. App unit tests, lint and types pass. Nothing has gone to the client.

## 1. What was built

| Change | Where |
|---|---|
| The notice's words, in the word list | `en.privacy` in `apps/web/src/strings/en.ts` |
| The screen, at `/privacy` | `apps/web/src/pages/PrivacyNotice.tsx`, route in `apps/web/src/App.tsx` |
| Which line covers each server table and each phone storage place | `apps/web/src/privacy/privacy-coverage.ts` |
| A test that reads `docs/data-map.md` and compares | `apps/web/src/pages/PrivacyNotice.test.tsx` |
| About's privacy line corrected, with a link to the full page | `en.about.privacyBody`, `apps/web/src/pages/About.tsx` |
| A link on the account screen | `apps/web/src/pages/account/Account.tsx` |
| The demo tour photographs the new screen on three phone sizes | `apps/web/e2e-demo/tour.spec.ts` |

## 2. Why this way

**The data map is the source.** The data map is the complete list of what the app may store, and a test already compares it with the live database. The privacy page describes the same facts for families, so it is written from the map line by line: every server table, every phone storage place, the "do not store" list, who can read what, and how data is removed.

**A test keeps the two in step.** A privacy page that falls behind the code is worse than none, because families act on it. While drafting this one, the About screen still said "No names", which stopped being true when caregivers' first names were added (ADR 0015). So `privacy-coverage.ts` maps each `### table` under "On the server" and each row of the tables under "On the phone", in order, to the page line that explains it. The test reads the map's headings and table rows and fails if either side has one the other lacks. Rows are counted, not just places, because one place (`tummy-plan`) has two rows. A second check compares the list with the tables in `apps/api/src/db/schema.ts`, the database's real source, so a table added in code but not in the map fails too. A new field inside an existing table is out of scope and noted in the code. A table that only fills while research is on maps to `null`, because the "Research" section covers it.

**Plain words, checked.** The words live in the word list, so the existing reading-level test checks each sentence of five or more words at 8th grade or lower. Several first drafts scored 8.3 to 9.4 and were split into shorter sentences.

**No dates or time frames.** The map's retention periods (180 days for the security record, 30 days for backups) are proposals that the client and Professor Gupta still confirm, and the project rules keep time frames out of client-facing work. The page says "The plan is to wipe them after a while", a deliberately loose phrase with no number in it. The daily cleanup is not yet scheduled on a server, so the page does not claim it already happens. When the periods are agreed and the cleanup runs, they can go in.

**Honest about the server.** The page says the people who run the server can see what is saved there, because the map's "Who can read what" says so. That row also says "nothing here identifies a person", which was written before first names were stored (ADR 0015). The page says first names are there but never contact details. The map's sentence needs the same fix; map changes go through Devin, so the PR lists it for him.

**Only what the code can promise.** The independent review caught lines that promised more than the code enforces. A first name is typed freely, so neither the page nor About can promise "no full names"; both say we ask only for a first name or nickname. The person who can delete the family, see the code again and open "Who is logging" is whoever signs in with an email, Google or Microsoft, which is not always the person who set the family up, so the page names them that way. A deleted tummy time stays on the server, marked deleted (ADR 0005), so the page says so. Signing out clears answers and progress as well as the log copy, so the page says that too.

## 3. Steps in order

1. Read `docs/data-map.md` end to end and listed each fact a family would care about.
2. Wrote `en.privacy`: what is saved with the family, what stays on the phone, what is never kept, who can see it, research, removing data, and a marked gap for questions.
3. Built `PrivacyNotice.tsx` from those groups: one heading and one list each, with the draft notice at the top.
4. Added the `/privacy` route and links from About and the account screen. Fixed About's "No names" line.
5. Wrote `privacy-coverage.ts` and the test that compares it with the map.
6. Shortened sentences until the reading-level test passed.
7. Broke each guarded thing on purpose and watched a test fail: a new table in the map, a renamed phone storage place, a second row under an existing place, the About link pointing elsewhere, a table mapped to the wrong line.
8. Fixed the independent review's findings (section 2, "Only what the code can promise").

## 4. Build it yourself

- Start from the data, not the page. List what is stored, where, who reads it and when it goes. The page is a translation of that list.
- To compare a Markdown document with code, slice the document between two `## ` headings, then match `^### (.+)$` for table names (any heading, so one with a space in it cannot slip past) or `^\| ([^|]+?) \|` for the first cell of each table row. Drop the header row and the `|---|` row.
- Compare as sets both ways (`toEqual`), not "contains". A one-way check passes when the map gains a table.

## 5. Run it

```bash
pnpm build:shared
cd apps/web && npx vitest run src/pages/PrivacyNotice.test.tsx src/strings
```

Open the app, go to About, and tap "Read what we keep and who can see it".

## 6. What is not done

- The study team approves the wording, and names who families contact. Until then the draft notice stays.
- One caregiver's name cannot be removed on its own (data map, ADR 0015). The page says so.
- A Spanish version waits for the translation work.
- Retention periods are not shown until they are confirmed.
- A deleted tummy time stays on the server, marked deleted, until the offline gap in ADR 0005 is solved. The page says so.
- The data map's "Who can read what" row still says nothing on the server identifies a person. Fixing it waits on Devin.
- Network addresses: the map says server error logs may show a visitor's address on a real server, not yet checked. The page makes no claim about network addresses until then.
- When the optional display names on the phone are built, the "Your baby's name" line must change (comment in `privacy-coverage.ts`).

Written with AI assistance. Waiting for review by Devin Ferrell.

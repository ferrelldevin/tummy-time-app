# Security review, Stage B

Block by block, each Stage B block that touches stored data, sign-in or the API adds a section here, checked against OWASP ASVS 5.0.0 (May 2025, https://github.com/OWASP/ASVS, folder `5.0/en`). Requirements are cited with the version, as the standard asks: `v5.0.0-8.2.2`. Level 1 everywhere; Level 2 for research data.

The person who wrote a block's code does not sign off its section. The Block 17 audit re-checks every section on a real server.

## Block 10: research event spine

Scope: `packages/shared/src/events.ts`, `apps/api/src/study/`, the study methods in `apps/api/src/db/account-scope.ts`, the `study_participants` and `study_events` tables, and `apps/web/src/study/`.

**Bottom line.** Every Level 1 requirement in the chapters below is met for this block. Item A is closed (4 Dec 2026). One Level 2 item is open (B); it matters only once the study is switched on, which needs the IRB and Block 15 first.

| Requirement | Level | Status | How it is met, or what is missing |
|---|---|---|---|
| v5.0.0-2.1.1 input rules documented | 1 | Met | Each event's fields and allowed values: `events.ts` and the Data dictionary tab of the trace Sheet; storage columns: `docs/data-map.md` |
| v5.0.0-2.2.1 allow-list validation | 1 | Met | Strict schemas: fixed choices, numbers, UUIDs, slugs; unknown fields and event names refused. Each event is checked on its own, so one the server does not know is refused and counted without costing the rest. The lesson and version must come from the lesson files, the screen, check, picture and choice positions must be ones that version has, and pathway tags must be in `studyPathwayTags` (item A, closed). Database checks repeat the rules, including a 64-character limit on IDs |
| v5.0.0-2.2.2 validation at a trusted layer | 1 | Met | The API validates every event again; the phone's checks are for the caregiver's phone only |
| v5.0.0-2.3.2 business limits | 2 | Met | 25 events a batch; times between 90 days old and 5 minutes ahead; one row per event ID |
| v5.0.0-2.4.1 anti-automation | 2 | Met | The API's default rate limit covers the study routes; batches are capped |
| v5.0.0-8.1.1 authorization rules documented | 1 | Met | Route comments in `study/routes.ts`; data map "Who can read what" |
| v5.0.0-8.2.1 function-level access | 1 | Met | `POST /api/study/events` needs a signed-in account (401 without one, tested). `GET /api/study/status` is open on purpose: it says only on or off |
| v5.0.0-8.2.2 data-specific access | 1 | Met | Events are kept only for this account's participants who have not withdrawn and had consented before the event, through the one account-scope door (enforced by `test/account-scope-guard.test.ts`, which now also fails if a schema table is not guarded); tested with two accounts, a withdrawn participant, an event from before consent, and an ID that belongs to another account |
| v5.0.0-8.3.1 enforced on the server | 1 | Met | The switch and the participant check are server-side; the phone's gates only avoid sending |
| v5.0.0-14.2.1 nothing sensitive in URLs | 1 | Met | Events travel only in the request body |
| v5.0.0-14.2.3 nothing to trackers | 2 | Met | No third-party scripts (unchanged); events go only to our own API |
| v5.0.0-14.3.1 client storage cleared at sign-out | 1 | Met | The study outbox is deleted with the log on sign-out, account deletion and a 401 |
| v5.0.0-14.3.3 no sensitive data in browser storage | 2 | Met | The outbox holds pseudonymous IDs and fixed choices only, and exists only while the study is on and a caregiver has consented |
| v5.0.0-16.3.2 failed authorization logged | 2 | **Open (B)** | An event for another account's participant is refused and counted in the answer, but no audit event is written |
| v5.0.0-16.5.3 fails securely | 2 | Met | Off writes nothing (404 to a signed-in phone with a well-formed batch; 401 or 400 first otherwise); only events that pass are written; the phone drops a batch whose envelope the server calls malformed instead of retrying it forever |

### Open items

- **A. IDs checked for shape, not against the lessons (medium). Closed 4 Dec 2026.** The API now checks each event against `studyContentIndex` (`packages/shared/src/content-index.generated.ts`, generated from `content/lessons` by `pnpm content:versions`): the lesson and version must come from the lesson files; screens, checks, pictures and choices are position tokens (`check-2`, `choice-3`) that the named version must have; pathway tags must be in `studyPathwayTags`. Every version a lesson has had stays in the index, so events a phone still holds for an older version are checked against that version. The app version is three numbers only. So no field can carry a word a caregiver typed. A web test fails if the index and the lessons disagree, and another if Getting started could produce a tag the server does not accept. Tested with a one-word name in each slug field.
- **B. Refused events are not audit-logged (low until the study is on).** Add an `audit_events` type for a refused study event, which is a data map change for Devin. Planned with Block 15.

Not covered here: retention, withdrawal and export of study data, which wait for the IRB plan (Block 15).

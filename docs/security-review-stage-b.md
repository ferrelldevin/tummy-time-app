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

## Block 11: owner sign-in and helpers

Scope: `apps/api/src/auth/` (owner sign-up and sign-in, password change and reset, "sign in with" providers, the family PIN and code, helper names), `apps/api/src/logging.ts`, the `logins`, `sessions` and `caregivers` tables, and `apps/web/src/pages/account/`.

Requirement wording was checked against the ASVS 5.0.0 text as given in the Japanese translation at https://coky-t.gitbook.io/owasp-asvs-ja (chapters V6, V7 and V12); the English CSV could not be fetched from this build machine. The Block 17 audit should check the IDs against the English text.

**Bottom line.** The review found one medium and seven low items, and the independent reviews of the fix found one high (H1) and two medium (M2, M3). Fixed in this block's security pull request: H1, M1, M3, L1, L3, L4, L6 and L7. Three wait on Devin because each needs a new stored value, a choice about sign-in, or a change to what a helper may do (M2, L2, L5). Nothing here needs a real server to fix, but several things can only be checked on one (list below).

| Requirement | Level | Status | How it is met, or what is missing |
|---|---|---|---|
| v5.0.0-6.2.1 password length | 1 | Met | 15 to 128 characters, counted the same way on the phone and the API (`passwordLength`) |
| v5.0.0-6.2.3 change needs the current password | 1 | Met | Password change sends `currentPassword` and checks it before anything changes |
| v5.0.0-6.2.4 common passwords refused | 1 | Met | `common-passwords.ts`, every entry of 15 or more characters from a list of a million common passwords (credit in `CREDITS.md`) |
| v5.0.0-6.2.8 password checked exactly as typed | 1 | Met (L7) | No cut-off or lower-casing. Passwords and PINs are now both put in one Unicode form (NFC) before hashing and checking, so the same word typed on two keyboards matches (`normalizeSecret` in `pin-hash.ts`, tested) |
| v5.0.0-6.3.1 brute force | 1 | Met | Five wrong tries lock the sign-in for 15 minutes; the API rate limit covers every auth route. Wrong passwords sent to confirm an owner action count toward the same lock (tested) |
| v5.0.0-7.5.1 re-authenticate before changing ways in | 2 | Met for password owners; **partly met** for provider-only owners (M2) | A new PIN, a new family code and linking a provider now need the password, or a sign-in in the last 10 minutes (ADR 0018). Linking is tied to the session that confirmed it (H1) |
| v5.0.0-12.3.1 encrypted connections, no fallback | 2 | Met (L6) | Mail always asks the server to switch to encryption (`requireTLS`), and an `SMTP_URL` may carry only a short list of harmless settings; anything else is refused at start-up (tested) |
| v5.0.0-16.3.2 failed authorization logged | 2 | **Open (L2)** | A helper's refused owner action (403) is answered but not written to `audit_events` |

### Items

- **H1. Linking could be finished with another session (high, found in the fix's review). Fixed.** Someone could start linking from a fresh family of their own, then finish the provider round trip with a stolen owner cookie and add their own Google account to that owner's sign-in. The round-trip cookie now holds the confirming session's ID hash, and the callback links only for that session (test: "finishes linking only with the session that started it").
- **M2. "Sign in again" can be one tap for provider-only owners (medium). Open, Devin's call.** If the phone's browser is still signed in to Google or Microsoft, a fresh sign-in needs no password, and it opens the 10-minute window. Options are in ADR 0018. It applied to deleting before this block too.
- **M3. "Sign in again" could switch the phone to another family (medium, found in the second review). Fixed.** The "sign in again" button was an ordinary provider sign-in. An owner who picked a different Google account would land in that account's family, or a new one, with this family's log still on the phone. It now uses its own mode, tied to the owner's session, and only the same owner login is let back in; any other account changes nothing (ADR 0018, tests under "signing in again as the owner already on this phone").
- **M1. Linking a provider needed no second check (medium). Fixed.** A phone left signed in, or a stolen owner cookie, could link the thief's Google or Microsoft account to the owner's sign-in, and that way in would survive a password change. Linking now starts with `POST /api/auth/providers/:provider/link`, which confirms the owner first; the old plain address always answers "not allowed" (ADR 0018).
- **L1. A new PIN or family code needed no second check (low). Fixed** the same way (ADR 0018).
- **L2. Audit detail (low). Open, needs a data map change.** Auth events do not say which way someone signed in (password, Google, Microsoft, family code), and refused owner actions are not recorded. Both need new values in `audit_events`, which is Devin's call.
- **L3. Log redaction (low). Fixed.** `currentPassword`, `newPassword`, `email` and `name` are now redacted at any depth. A test runs a real sign-up, wrong sign-in, password change, PIN set, helper name, reset request and reset at trace level and checks that no email, password, name, PIN, code or token reaches any log line. Side effect: an error's `name` is redacted too; its `type` still shows the error class.
- **L4. The account-scope guard missed one table (low). Fixed.** `caregivers` is now in the guard test's list, so a query on it that does not filter by account fails the build.
- **L5. Helpers can edit and delete log entries (low). Open, Devin's call.** ADR 0014 says a helper can read and add. The API lets any family member edit and delete entries. Either the ADR or the API should change.
- **L6. Mail encryption (low). Fixed** (see 12.3.1 above). The first fix refused a list of bad settings; the review showed others (`service`, `sendmail`, `proxy`, `jsonTransport`) could send or drop mail, so it is now a list of allowed ones (`docs/runbook.md`).
- **L7. Unicode forms (low). Fixed** (see 6.2.8 above). A password saved before this from text in another form would stop matching; no real passwords are stored yet.

### Still to check on a real server (Block 17)

- Cookie flags and HSTS as the browser sees them behind the real proxy.
- The rate limit and lockout with the real client address behind the proxy.
- Real Google and Microsoft round trips, including linking.
- Answer times for a known and an unknown email, and Argon2 time under load.
- Mail actually switching to encryption with ODU's mail server.
- The expired-session cleanup timer, and container logs (no secrets, no personal data).

Not covered here: removing a linked provider. It needs a new audit type and a route; both wait on the data map.

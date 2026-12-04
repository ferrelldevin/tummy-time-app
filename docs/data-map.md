# Data map

The complete list of what this app may store. **If a field is not on this page, the code may not store it.** From Block 3 on, an automatic test compares the live database to this page and fails the build on any difference.

To add a field: change this page first, in its own pull request, with Devin's approval. Then write the code.

Status: Proposed for the walking skeleton (Blocks 3 to 7). All data is made-up sample data until Dr. Gupta says in writing where real data may live.

## What we deliberately do not store

- Names of caregivers or babies on the server. An optional display name may stay on the phone only (below)
- Email addresses, phone numbers, home addresses
- Birth dates (if age is ever needed, it is asked as a range)
- Free-text notes (people type names and health details into notes)
- Network (IP) addresses, device IDs, location
- Photos, audio, video from caregivers
- Anything for a study, until the IRB rules

## On the server (database)

### accounts
One row per family account.

| Field | What it is | Why we need it | Personal? |
|---|---|---|---|
| id | Random ID made by the server | Links sessions and logs to an account | No |
| code_lookup | Keyed hash of the family code | Find the account at sign-in. The code itself cannot be read back | No |
| pin_hash | Argon2id hash of the PIN | Check the PIN. The PIN cannot be read back | No |
| failed_attempts | Count of wrong PINs in a row | Lockout | No |
| locked_until | When a lockout ends | Lockout | No |
| created_at | When the account was made | Support and cleanup | No |

### sessions
One row per signed-in phone.

| Field | What it is | Why we need it | Personal? |
|---|---|---|---|
| id_hash | SHA-256 hash of the session token | Recognize the phone. A database leak does not leak live sessions | No |
| account_id | Which account | Know whose data to show | No |
| created_at | When the phone signed in | 90-day limit | No |
| last_seen_at | Last use | 30-day idle limit | No |
| expires_at | When it ends | Expiry | No |

### tummy_logs
One row per tummy time.

| Field | What it is | Why we need it | Personal? |
|---|---|---|---|
| id | Random ID made on the phone | Lets a phone resend safely | No |
| account_id | Which account | Ownership | No |
| started_at | When the tummy time began | The log | Low: a time of day, tied to no name |
| duration_seconds | How long it lasted | The log | No |
| rev | Server counter value at the last change | Sync | No |
| updated_at | When it last changed | Sync, support | No |
| deleted_at | Set when deleted | Lets a delete reach the other phone | No |

### audit_events
A security record of account events.

| Field | What it is | Why we need it | Personal? |
|---|---|---|---|
| id | Random ID | Key | No |
| type | One of: sign_up, sign_in, sign_in_failed, lockout, sign_out, account_deleted | Spot attacks, answer "what happened" | No |
| account_id | Which account, if known | Same | No |
| created_at | When | Same | No |

## On the phone

| Where | What | Why | Cleared when |
|---|---|---|---|
| Cookie | Session token (HttpOnly, so page scripts cannot read it) | Stay signed in | Sign-out, expiry |
| IndexedDB | This account's tummy logs (the same fields as the server, plus a "could not be saved" mark), the outbox of unsent changes (which entry, save or delete, and its order in line), the last `rev` seen | Work offline, sync | Sign-out here or everywhere, account deletion, the server saying this phone is no longer signed in, and before a new sign-in or sign-up |
| Cache storage | The app's own built files only: page, scripts (lessons and When to call are compiled into them), styles, manifest, icons. Never an answer from the API; a build check and a browser test enforce that | Open without signal | Replaced as a whole when the app updates. Kept on sign-out, because it holds no account data |

### Phone-only plan data (approved by Devin: Getting started and lessons done on 29 Nov 2026, lesson activities on 3 Dec 2026, display name on 4 Dec 2026)

| Where | What | Why | Cleared when |
|---|---|---|---|
| localStorage `tummy-plan` | "Getting started" answers as ranges only: baby's age range (for example "2 to 4 months"), how many weeks of pregnancy at birth as a range (for example "28 to 33 weeks", or "not sure"), up to three topic flags (spit-up, tubes or wires, head turns), "how is it going" (one of four choices); the IDs of lessons marked done; and, for each lesson with a "Try it" activity, what happened to it: "done" or "saved for later", the "How did it go?" answer if one was given (one of four fixed choices: really well, okay, a little hard, we had to stop), and whether the later check-in was closed without an answer | Pick and order the lessons, show the corrected-age range, remind the caregiver once about an activity they saved for later |  "Start over on this phone" on About, signing out (here or everywhere), deleting the account, or clearing the browser. Kept when a session ends on its own, because nobody chose that |
| localStorage `tummy-plan` | An optional display name for the caregiver and one for the baby, as typed (up to 40 characters each). Not built yet | Lets the app greet the family by name | The same as the rest of `tummy-plan`. Never sent to the server, never in an event, never in a log; a test fails the build if a name appears in any request |
| localStorage `tummy-demo-server` | Demo build only (`docs/demo.md`): the pretend server's accounts, PINs in plain text, sessions and logs, all made up | Lets the demo run with no server | "Reset the demo" on About, or clearing the browser. Never in the real build |

Nothing in these rows is sent to the server. Quick-check and picture-sort answers are not stored at all here. No birth date, no due date, no free text other than the optional display name, and no time stamps on activities. The activity answers are kept only so the app can follow up with this caregiver; they are not study data, and using them for research waits for the IRB.

## Research events: approved, not built (approved by Devin on 4 Dec 2026)

Built in Block 10 and later, **switched off**. Nothing below is written anywhere until the IRB approves the study and that approval is recorded in the app's settings; a test fails the build if any of it is written while the switch is off. When a table is built, its rows move up into "On the server" and the data map test then checks them. The full list, with values and when each is recorded, is the requirements trace and data dictionary Sheet (Data dictionary tab): https://claude.ai/artifact/7KfYQWRfBJ4SypdwgumRD6

### Proposed table: study_participants

| Field | What it is | Why we need it | Personal? |
|---|---|---|---|
| id | Random ID per caregiver, inside a family account | Links visits and surveys for one caregiver (her area 7) | No |
| account_id | Which family account | Ownership | No |
| consent_version | Which consent form was agreed to | Consent tracking | No |
| consented_at, withdrawn_at | When consent was given or withdrawn | Consent tracking | No |
| relationship, first_child, children_count, infant_age_band, born_early_band, language | Sign-up answers as fixed choices and ranges only (values in the Sheet) | Describe who took part | Low: ranges only, tied to no name |

### Proposed table: study_events

| Field | What it is | Why we need it | Personal? |
|---|---|---|---|
| id | Random ID made on the phone | Resend safely from the offline outbox | No |
| participant_id | Which caregiver | Link events | No |
| type | One of the event names in the Sheet (visit_start, screen_view, lesson_start, lesson_finish, check_answer, activity_choice, activity_how, checkin_result, badge_earned, media_action, assessment_answer, and the rest listed there) | Her area 4 usage questions | No |
| lesson_id, screen, item_id | Where in the content | Same | No |
| content_version | Which version of the lesson | CONSORT-EHEALTH and her area 7 | No |
| value | A fixed choice from the Sheet, a number, or empty. Never free text | The answer or result | No |
| phone_time, server_time | When it happened, and when it arrived | Order events recorded offline | No |

Not in any study table: names, free-text notes, exact dates of birth or due dates, device IDs, network addresses. A separate contact list for future contact, if the IRB allows one, is never joined to these tables.

## In logs

Request method, path, status, duration, a random request ID. Never: PIN, family code, cookie, session token, request bodies, network address. Checked on a full run of the production stack in the Block 8 review (all four containers' logs read, test certificate for `localhost`): none of these appeared. Not yet checked on a real server, where Caddy's error lines may show a visitor's address.

## Who can read what

| Who | Can read |
|---|---|
| A signed-in phone | Only its own account's rows |
| The app's database user | Rows in these tables. Cannot change the tables themselves |
| The migration database user | Table structure. Used only during deploys |
| Whoever administers the server | Everything in the database. This is why nothing here identifies a person |

## How long we keep it

| Data | Kept until |
|---|---|
| Account and its logs | The caregiver deletes the account (in the app), which erases every row for good |
| Sessions | Expiry. An ended session is refused and removed the next time it is presented. The daily cleanup (`pnpm db:cleanup`) removes the rest, once it is scheduled on the server |
| Deleted log entries (marked) | The plan is 90 days after deletion, then erased. **They are not erased yet**: a phone offline longer than that would never hear of the delete (ADR 0005, "Known gap"). They stay until that is solved |
| Audit events | 180 days, removed by the daily cleanup once it is scheduled on the server |
| Backups | In a private folder on the server's disk. 30 days, then the backup script deletes them (to confirm with whoever runs the server). Unencrypted until that is decided |

Retention periods are proposals. The client and Dr. Gupta confirm them in Block 9.

## Not yet decided (each needs a row here before any code)

- Email address, if the client chooses email sign-in. It would be stored apart from any study data.
- Intake answers, lesson progress and lesson activities: phone only (above). Moving them to the server (to follow the family across phones) needs new rows here.
- Quick-check and picture-sort answers: not stored. Storing them would be study-like data and waits for the IRB.
- Study consent, events and survey answers: shapes approved above, switched off until the IRB rules. Survey instruments and free-text notes still need their own rows.

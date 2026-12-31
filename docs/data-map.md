# Data map

The complete list of what this app may store. **If a field is not on this page, the code may not store it.** From Block 3 on, an automatic test compares the live database to this page and fails the build on any difference.

To add a field: change this page first, in its own pull request, with Devin's approval. Then write the code.

Status: Proposed for the walking skeleton (Blocks 3 to 7). All data is made-up sample data until Dr. Gupta says in writing where real data may live.

## What we deliberately do not store

- Names of caregivers or babies on the server. An optional display name for the caregiver may stay on the phone only (below). Never a baby's name, anywhere (ADR 0026). A caregiver's first name or nickname is the one exception (ADR 0015, caregivers below)
- Email addresses in readable form, phone numbers, home addresses. An owner's email is kept only as a keyed hash (ADR 0014); a reset mail goes to the address the person types, if its hash matches
- Anything a "sign in with" provider could tell us besides its account number: email, name, picture, contacts
- Sign-ins for helpers who use the family code. ADR 0015 keeps only a first name or nickname and who they are to the baby (caregivers below); a helper never has a sign-in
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
| pin_hash | Argon2id hash of the PIN. Empty for a family made by an owner until the owner turns on sharing (ADR 0014) | Check the PIN. The PIN cannot be read back. The code opens nothing while it is empty | No |
| code_encrypted | The family code, encrypted (AES-256-GCM, key derived from the server secret, the family ID bound in). Empty for families made before ADR 0014 | Let the owner see and share the code again. Only an owner session can read it | No: it opens nothing without the PIN |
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
| login_id | Which owner sign-in started this session (ADR 0014). Empty for a session started with the family code | Tell owner sessions from helper sessions; end a login's other sessions after a password change, and all of them after a reset | No |
| caregiver_id | Which caregiver is using this family-code phone. Empty until they pick or add themselves, and always empty for owner sessions (they use caregivers.login_id) | Tag what this phone logs | No |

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
| caregiver_id | Who logged it. **Set by the server from the session when the entry is first saved, never from what the phone sends;** an edit or undo never changes it. Empty for entries saved before this change | Show who did each tummy time; the owner's view | Low: points at a first name inside the family |
| baby_id | Which baby this tummy time was for, picked on the phone (ADR 0026). The server checks that the baby belongs to the same family, and the database holds it to that. Empty for entries saved before baby profiles, until the family says whose they are. Deleting a baby first marks each of that baby's times deleted and clears this field, with a new rev, so every phone hears of it; a time that arrives later for a deleted baby is kept with no baby | Keep each baby's times and totals apart | Low: points at an icon and a color inside the family |

### audit_events
A security record of account events.

| Field | What it is | Why we need it | Personal? |
|---|---|---|---|
| id | Random ID | Key | No |
| type | One of: sign_up, sign_in, sign_in_failed, lockout, sign_out, account_deleted, owner_added, password_changed, password_reset, code_rotated, pin_set, identity_linked | Spot attacks, answer "what happened" | No |
| account_id | Which account, if known | Same | No |
| created_at | When | Same | No |

The next three tables hold the owner sign-in (ADR 0014). Nothing in them is stored for families who keep using the family code alone.

### logins
One row per owner sign-in. At most one per family for now.

| Field | What it is | Why we need it | Personal? |
|---|---|---|---|
| id | Random ID made by the server | Key | No |
| account_id | Which family this person owns (one login per family) | Ownership | No |
| email_lookup | Keyed hash (HMAC-SHA-256) of the email address, after it is trimmed, put in Unicode NFC and lower-cased, in that order. Empty for an owner who signs in only with a provider | Find the login at sign-in, and check a typed address for a reset. The address cannot be read back, and a database dump does not list it | Low: an email can only be confirmed by someone who already knows it and holds the server secret |
| password_hash | Argon2id hash of the password. Empty with the email | Check the password. It cannot be read back | No |
| failed_attempts | Count of wrong passwords in a row | Lockout | No |
| locked_until | When a lockout ends | Lockout | No |
| created_at | When the login was made | Support | No |

### login_identities
One row per "sign in with" provider linked to a login.

| Field | What it is | Why we need it | Personal? |
|---|---|---|---|
| id | Random ID | Key | No |
| login_id | Which login | Ownership | No |
| provider | One of: google, microsoft | Which provider to ask | No |
| subject_lookup | Keyed hash of the provider's account number for this person. Never the provider's email, name or picture, which we do not ask for | Find the login when the provider says who signed in | Low: the provider's own number, hashed |
| created_at | When it was linked | Support | No |

### password_resets
One row per reset link sent. Only used once a mail service is configured.

| Field | What it is | Why we need it | Personal? |
|---|---|---|---|
| id | Random ID | Key | No |
| login_id | Which login | Know whose password to change | No |
| token_hash | SHA-256 hash of the 256-bit token in the link | Check the link. A database leak does not leak working links | No |
| expires_at | 30 minutes after it was made | Expiry | No |
| used_at | When the link was used | Single use | No |
| created_at | When it was made | Support; the link must run out after it was made | No |

### study_participants

Research data (Block 10, ADR 0012; shapes approved by Devin on 4 Dec 2026; the phone outbox row, what `value` holds, and the "Low" marks on times approved by Devin in PR #17, also on 4 Dec 2026). **Switched off:** nothing is written here unless the study is on, which needs `STUDY_ENABLED=true` and a recorded IRB approval (`STUDY_IRB_APPROVAL`). One row per caregiver who consented, inside a family account; the caregiver picks who they are at consent (Block 15). Fixed choices and ranges only, with database checks. Event names and values: the Data dictionary tab of the trace Sheet, https://claude.ai/artifact/7KfYQWRfBJ4SypdwgumRD6.

| Field | What it is | Why we need it | Personal? |
|---|---|---|---|
| id | Random ID made by the server, one per caregiver | Links one caregiver's events and surveys (her area 7) | No |
| account_id | Which family account | Ownership; every query filters by it | No |
| consent_version | Which consent form was agreed to | Consent tracking | No |
| consented_at | When consent was given | Consent tracking | Low: a time, tied to no name |
| withdrawn_at | When consent was withdrawn, if it was | Stop storing; Block 15 decides what happens to what was stored | No |
| relationship | One of: mother, father, other-parent, grandparent, other-family, other-caregiver | Tell caregivers apart; describe who took part | Low |
| first_child | One of: yes, no, prefer-not | Describe who took part | Low |
| children_count | One of: 1, 2, 3-plus | Same | Low |
| infant_age_band | One of: 0-1m, 1-2m, 2-4m, 4-6m, 6m-plus | Same | Low: a range, not a birth date |
| born_early_band | One of: on-time, 34-36, 28-33, before-28, not-sure (weeks of pregnancy at birth) | Same | Low: a range |
| language | One of: en, es | Same | No |

### study_events

Switched off with the table above. Each event's fields go into these columns; the mapping is `toRow` in `apps/api/src/study/routes.ts`.

| Field | What it is | Why we need it | Personal? |
|---|---|---|---|
| id | Random ID made on the phone | A resent event is stored once | No |
| participant_id | Which caregiver | Link events | No |
| type | One of the built event names in `packages/shared/src/events.ts`; the database refuses any other | Her area 4 usage questions | No |
| lesson_id | Which lesson, as the content file names it | Same | No |
| screen | Which screen of a guided lesson (1 to 12) | Same | No |
| item_id | Which quick check or picture | Same | No |
| content_version | Which version of the lesson | CONSORT-EHEALTH and her area 7 | No |
| value | One of: a fixed choice (for example `okay`, `choice-2`), a whole number (seconds), the app's version (`0.0.0`), or pathway tags joined by commas (`core,tubes`). The database refuses spaces and capitals, so no sentence or name fits | The answer or result | No |
| phone_time | When it happened, by the phone's clock | Order events recorded offline | Low: a time, tied to no name |
| server_time | When it arrived | Check the phone's clock | No |

Not in any study table: names, free-text notes, exact dates of birth or due dates, device IDs, network addresses. Baby profiles are never joined to the study tables, and no event carries a baby ID. A separate contact list for future contact, if the IRB allows one, is never joined to these tables.

### caregivers
One row per person who uses the family: the owner, and each helper who used the family code. A family can have at most 20 helper caregivers; the owner's own row does not count toward that limit.

| Field | What it is | Why we need it | Personal? |
|---|---|---|---|
| id | Random ID made by the server | Links a session and the tummy times to this person | No |
| account_id | Which family | Ownership; every query filters by it | No |
| display_name | A first name or nickname, as typed, 1 to 40 characters. The screen asks for a first name or nickname, never a full name | Show who logged each tummy time; let a helper pick themselves on another phone | Yes: low. A first name or nickname inside one family, tied to no contact details |
| relationship | One of: mother, father, other-parent, grandparent, other-family, other-caregiver (the same list as study_participants) | "Who are you to the baby", for the owner's view and, later, tips that fit the person | Low |
| login_id | The owner sign-in this row belongs to. Empty for helpers | Ask the owner once, not on every phone | No |
| basics_done_at | When this person finished the short start (the basics, how to log). Empty until then | Show the owner who has had the basics; stop reminding the person | Low: a time |
| created_at | When the row was made | Support | No |

### babies
One row per baby in a family (ADR 0026). An icon and a color tell babies apart. No name, no birth date, no age. A family can show at most 12 babies, and an icon is used once among the babies it shows.

| Field | What it is | Why we need it | Personal? |
|---|---|---|---|
| id | Random ID made on the phone | Links tummy times to this baby; lets a phone resend safely | No |
| account_id | Which family | Ownership; every query filters by it | No |
| icon | One of 12 fixed picture words in one list (`BABY_ICONS` in `packages/shared/src/babies.ts`); the database checks the same list. The set waits on Devin's pick. Until then the words are the recommended set: bear, bunny, cat, dog, elephant, fish, fox, frog, penguin, snail, squirrel, whale | Tell babies apart with no name | No |
| color | One of six fixed color words (`BABY_COLORS`, also checked by the database): sage, sun, teal, lilac, clay, sky | Same | No |
| hidden_at | When the family chose "Stop showing this baby". Empty while the baby is showing. We never ask why | Put a baby away and keep the times | Low: a time, tied to no name or reason |
| created_at | When the row was made | The order on screen | No |

**Approved by Devin on 30 Dec 2026:** the icon, the color and which baby each time belongs to (3:34 PM), and the time a baby was hidden, the week the setup answers were given and the setup answers once per baby with the baby picked last (3:39 PM, the two phone-only items are below). No photos, names, birth dates, "twin" or "triplet", or anything that ties a baby to the study.

## Who is using the family code (ADR 0015)

**Approved by Devin on 14 Dec 2026** (storing a caregiver's first name or nickname on the server, ADR 0015, PR #63). The caregivers table and the two caregiver_id columns above are built in the pull request after it; merging still waits on his word.

### Research use: off until the IRB rules
Using these tags for research (comparing caregivers, linking a caregiver to a study participant, exporting logs by caregiver) waits for the IRB, like every study field. `caregivers` is never joined to `study_participants` or `study_events`. The app itself never compares or ranks caregivers.

### Who can read what
Everyone signed in to the family sees its caregivers' first names or nicknames and who they are to the baby (a helper needs the list to pick themselves on a new phone). The owner's view "Who is logging" is for the owner, or anyone in a family with no owner; not for helpers. The server holds to this, not only the screen: a helper in a family with an owner is told whether someone had the basics for their own row only.

### Kept until
Deleted with the family, with its tummy times. One caregiver's name cannot be removed on its own yet: only deleting the family removes it.

### How many
At most 20 helpers per family (a limit that stops a script from filling the table), plus the owner's own row, which is always allowed.

## On the phone

| Where | What | Why | Cleared when |
|---|---|---|---|
| Cookie | Session token (HttpOnly, so page scripts cannot read it) | Stay signed in | Sign-out, expiry |
| Cookie `__Host-tummy_oidc` | Only during a "sign in with" round trip: the provider, a random state value, a nonce and the PKCE verifier, signed by the server (HttpOnly) (ADR 0014) | Check that the answer from Google or Microsoft belongs to the sign-in this phone started | When the round trip ends, or after 10 minutes |
| IndexedDB | This account's tummy logs (the same fields as the server, including the caregiver ID that says who logged each one and the baby ID that says whose time it was, plus a "could not be saved" mark; caregivers' names are never stored here, only held in memory while the app is open), the outbox of unsent changes (which entry, save or delete, whether a save is an edit that may only change an entry still on the server (ADR 0016), and its order in line), the last `rev` seen; the family's babies (ID, icon, color, order, and hidden or not) (ADR 0026) | Work offline, sync | Sign-out here or everywhere, account deletion, the server saying this phone is no longer signed in, and before a new sign-in or sign-up |
| Cache storage | The app's own built files only: page, scripts (lessons and When to call are compiled into them), styles, manifest, icons. Never an answer from the API; a build check and a browser test enforce that | Open without signal | Replaced as a whole when the app updates. Kept on sign-out, because it holds no account data |
| sessionStorage `tummy-demo-update` | Approved by Devin (PR 99). Demo build only: the names of the demo's built files for each version this tab ran or reloaded toward, with when (dropped after 10 minutes, at most 8); and, only across a reload the demo's own version check makes, the address of the screen the person was on (for example `/lessons`), read back once by the next start. No person, no account, no answers | Never reload in a loop, or back to an older version, when the host's copies disagree; reopen the same screen after the update reload instead of Home | Closing the tab or the home screen app; each version after 10 minutes; the screen as soon as it is read back (ignored if older than 1 minute). Never in the real build |

### Not stored, on purpose
- The email address in readable form. A reset mail goes to the address the person types, if its hash matches.
- Anything the provider could tell us besides its account number: email, name, picture, contacts.
- A sign-in for each helper. Helpers still use the family code and PIN, with no sign-in of their own. Their first names or nicknames are stored on the server, in `caregivers` above (ADR 0015), and never on the phone.

### Kept until
- Logins and linked providers: deleted with the family.
- Reset links: removed by the daily cleanup once they have run out or been used.

### Phone-only plan data (approved by Devin: Getting started and lessons done on 29 Nov 2026, lesson activities on 3 Dec 2026, display name on 4 Dec 2026)

| Where | What | Why | Cleared when |
|---|---|---|---|
| localStorage `tummy-plan` | For each baby (ADR 0026, approved by Devin on 30 Dec 2026): a random ID, the icon and color, and the "Getting started" answers as ranges only, with the week they were given, so the age range can move on; also which baby was picked last. Answers given on this phone before it knew the baby (signed out, or before baby profiles) are kept the same way, with their week, until they are given to a baby or removed. The answers are: baby's age range (for example "2 to 4 months"), how many weeks of pregnancy at birth as a range (for example "28 to 33 weeks", or "not sure"), up to three topic flags (spit-up, tubes or wires, head turns), "how is it going" (one of four choices). Once per phone, not per baby: the IDs of lessons marked done; and, for each lesson with a "Try it" activity, what happened to it: "done" or "saved for later", the "How did it go?" answer if one was given (one of four fixed choices: really well, okay, a little hard, we had to stop), and whether the later check-in was closed without an answer | Pick and order the lessons, show the corrected-age range, remind the caregiver once about an activity they saved for later |  "Start over on this phone" on About, signing out (here or everywhere), deleting the account, or clearing the browser. Kept when a session ends on its own, because nobody chose that |
| localStorage `tummy-plan` | An optional display name for the caregiver, as typed (up to 40 characters). Not built yet. (Until 31 Dec 2026 this row also allowed one for the baby. Removed: nothing was built from it, and Devin approved icon and color only for babies, no names, on 30 Dec 2026, ADR 0026) | Lets the app greet the family by name | The same as the rest of `tummy-plan`. Never sent to the server, never in an event, never in a log; a test fails the build if a name appears in any request |
| IndexedDB `tummy-study` | Only while the study is on and this caregiver has consented: research events waiting to be sent (the fields in `study_events` above, minus `server_time`) | Keep events recorded offline until they can be sent | Each event once the server has answered for it; the whole store on sign-out, account deletion, or when the server says the study is off. Never created while the study is off: browser tests walk the guided and scrolling lessons, Getting started and saving a tummy time, and a unit test the check-in, and find no outbox and no request to `/api/study` |
| localStorage `tummy-demo-server` | Demo build only (`docs/demo.md`): the pretend server's accounts, PINs in plain text, sessions and logs, all made up. With owner sign-in (ADR 0014), also an owner email as typed (the sign-up screens ask for a made-up one). Passwords are never saved; they stay in the page's memory | Lets the demo run with no server | "Reset the demo" on About, or clearing the browser. Never in the real build |

Nothing in the `tummy-plan` rows is sent to the server. Only the `tummy-study` row is ever sent, and only while the study is on and the caregiver has consented. Quick-check and picture-sort answers are not stored in `tummy-plan`. No birth date, no due date, no free text other than the optional display name, and no time stamps on activities. The activity answers are kept only so the app can follow up with this caregiver; they are not study data, and using them for research waits for the IRB.

## In logs

Request method, path, status, duration, a random request ID. Never: PIN, family code, password, email address, reset link, provider tokens, cookie, session token, request bodies, network address. Checked on a full run of the production stack in the Block 8 review (all four containers' logs read, test certificate for `localhost`): none of these appeared. Not yet checked on a real server, where Caddy's error lines may show a visitor's address.

## Who can read what

| Who | Can read |
|---|---|
| A signed-in phone | Only its own account's rows |
| A helper (signed in with the family code, in a family that has an owner) | The family's logs and its caregivers' first names. Not the owner's view "Who is logging", the family code, the PIN or the owner's sign-in, and cannot delete the family (ADR 0014) |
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
| Owner sign-in and linked providers (ADR 0014) | Deleted with the family |
| Caregivers: first name or nickname, who they are to the baby, basics done (ADR 0015) | Deleted with the family. One caregiver cannot be removed or renamed on their own yet |
| Babies: icon and color (ADR 0026) | Until the family deletes that baby, or the family. Deleting a baby deletes that baby's tummy times first (marked deleted, with no baby), so every phone hears of it. Hiding a baby keeps both |
| Password reset links (ADR 0014) | Removed by the daily cleanup once they have run out (30 minutes) or been used |
| Backups | In a private folder on the server's disk. 30 days, then the backup script deletes them (to confirm with whoever runs the server). Unencrypted until that is decided |

Retention periods are proposals. The client and Dr. Gupta confirm them in Block 9.

## Not yet decided (each needs a row here before any code)

- Email address: chosen (Devin, 13 Dec 2026). Proposed above as a keyed hash only, in its own table, never joined to study data.
- Intake answers, lesson progress and lesson activities: phone only (above). Moving them to the server (to follow the family across phones) needs new rows here.
- Quick-check and picture-sort answers: not stored. Storing them would be study-like data and waits for the IRB.
- Study consent screen and survey answers (Block 15): survey instruments and any free-text notes still need their own rows. The tables above are switched off until the IRB rules.

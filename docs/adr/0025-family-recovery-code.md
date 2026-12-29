# 0025: A one-time recovery code for families with no owner

Status: Proposed. The project lead said yes to the approach on a call on 29 Dec 2026. It adds a stored field (`accounts.recovery_lookup`), so `docs/data-map.md` changes in the same pull request and the merge waits for the project lead's OK on that field.

## Context
- A family can start "without an email" (`/create-account`): the server makes a 12-character family code, and the family picks a 6-digit PIN. Until now, a family that lost either one had no way back in. The sign-up screen said so: "We cannot get this code back for you yet." Threat model #7 left recovery open.
- A family with an owner already has a way back: the owner's email and password, with a reset link once mail is set up (ADR 0014). The owner can also see the family code again and set a new PIN.
- The question came from the team's task list: "Add a one-time recovery code shown at sign-up (needs a new stored field in the data map)?"

## What established practice says
- **NIST SP 800-63B-4, look-up secrets (sections 3.1.2.1 and 3.1.2.2):** made by an approved random bit generator; each one "used successfully only once"; stored hashed. A secret shorter than 112 bits must also be salted and hashed with a password hashing scheme, and the verifier must rate-limit failed tries.
- **OWASP Multifactor Authentication Cheat Sheet:** at least 64 random bits; invalidate each code after use and issue a replacement; ask users to keep codes offline; tell the user when a replacement is issued; limit failed tries.
- **Products people know** (GitHub, Google backup codes): shown once, with copy and download, used once, a new set any time from the account page, and the old set stops working when a new one is made.

## Decision
- **One code, 24 characters** from the family code's alphabet (no look-alikes), shown as six groups of four: `ABCD-EFGH-JKMN-PQRS-TUVW-XYZ2`. That is about 119 random bits, above NIST's 112, so the server may keep it as a plain approved hash and can find the family from the code alone (a salted hash could not be looked up). Made by `crypto.randomInt` in `apps/api/src/auth/recovery-code.ts`; no cryptography written here.
- **Stored only as a keyed hash:** HMAC-SHA-256 with its own key derived from `CODE_LOOKUP_SECRET` (HKDF label `tummy-time/recovery-code-lookup/v1`, `apps/api/src/auth/keys.ts`), in the new column `accounts.recovery_lookup`. A database check allows only 64 hex characters there, so a readable code cannot be stored by mistake. The code is never logged and never kept on the phone.
- **Shown once at sign-up, on its own screen after the family code.** The family code is for sharing with helpers; the recovery code is private. Two screens keep a screenshot of one from carrying the other. The screen has a Copy button and says to write it down or keep it in a password app.
- **Using it (`POST /api/auth/recover`):** the recovery code and a new PIN. In one database statement the matching family gets the new PIN hash and the next code's hash in place of the used one, and its wrong-PIN count and lock are cleared. Because the match and the swap are one statement, two phones sending the same code at once cannot both win. Then, like a password reset, every phone of the family is signed out, this phone signs in, and the family sees its family code and its new recovery code once. A family made before the code was kept encrypted (before ADR 0014) gets a new family code, since the old one cannot be shown.
- **Guessing:** the same rate limit as sign-in (10 a minute per network address), an Argon2id hash of the new PIN made before the lookup every time so a wrong code costs the same as a right one, and one answer (401 `sign_in_failed`) for a code that matches nothing, a used code and a family with an owner. Common PINs are refused first, without spending the code.
- **Making a new one (`POST /api/auth/recovery-code`, Account > "Make a new recovery code"):** only for a family with no owner, only with the PIN (it shares the PIN lockout). The old code stops working at once.
- **Families with an owner have none.** Adding an owner clears the recovery code, and the recover route never matches a family with an owner, even if a code were left behind.
- Three new audit types: `recovery_used`, `recovery_code_made`, and `recovery_failed` for a code that opened nothing (kept apart from wrong family codes, so probing recovery codes can be seen on its own).
- **All or nothing:** the swap, a new family code when one is needed, signing out every phone and the audit row run in one database transaction. If any step fails, the old recovery code still works. The new session starts only after the commit.
- **The codes come first on the phone:** the screen shows the family code and the new recovery code as soon as the server answers, before it clears the phone's copy of the log.
- The code is on the log redaction list (`recoveryCode`), with the redaction test probing it.

## Options not taken
- **Ten codes, as GitHub and Google give.** One code, replaced each time it is used, is easier for a tired parent to keep track of. Ten is right when codes are spent at every sign-in on a new device; this one is for losing the code or PIN, which should be rare.
- **A shorter code (16 to 20 characters) stored with a salted password hash.** NIST allows it with a per-account limit, but the family could not be found from the code alone, so the code would need a second part (a "selector") or the family code, which is what was lost. 24 characters is longer to type, once, in a rare moment, with no extra moving parts.
- **Keep other phones signed in after recovery.** Ending every session is what a password reset does here already (ADR 0014), so a lost or taken phone loses its way in, and every phone shows that something changed. The cost: helpers sign in again with the code and the new PIN.
- **Email or text recovery.** The family chose to give no email, and there is no mail service yet.

## Consequences
- A new stored field and two audit types: `docs/data-map.md` and migration `apps/api/drizzle/0004_recovery_code.sql`. The data-map test compares the live database with the map.
- Families made before this change have no code until they make one on the Account page (with the PIN).
- A family that loses the recovery code and the PIN, or the code and the family code, while no phone is signed in, is still locked out. The recover screen says to ask the TeleTummy team.
- Anyone who has the recovery code can set a new PIN and sign out the family's phones. The screens say to keep it private; it opens nothing more than the code and PIN together already did.
- **If the answer never reaches the phone** (the connection drops after the server saved the change), the old code no longer works and the new one was not seen. A family that still knows its family code signs in with it and the new PIN they just chose, then makes a new recovery code on Account. A family that lost its family code too is locked out. A short "replay" window would close this, but it needs another stored field; left for a decision.
- **In a family with no owner, everyone with the code and PIN can make a new recovery code**, which quietly ends the one the parents saved. This is the same trust the code and PIN already carry (they can also add an owner or delete the family). The Account card says whether the family has a code, but not who made it or when; telling the family when a new one is made would need another stored field.
- A sign-in that checked the old PIN a moment before a recovery can still finish and start a session (the same narrow window exists when an owner changes the PIN).

## Reopen if
- Mail is set up: an optional email for code-only families may be simpler.
- Families report losing the recovery code often: consider a printable sheet or a download.
- The project lead wants the other phones kept signed in.

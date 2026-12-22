# 0014: An owner sign-in for the family, and the family code for everyone else

Status: Accepted (Dec 14, 2026). The pull request that added it merged into `main` with Devin's OK, which was the condition this record set. Amends ADR 0003 (which stays the record of the family-code method) and adds to ADR 0004.

## Context
- On 13 Dec 2026 Devin chose the sign-in: email and password, or "sign in with" options, and still a code a parent can share with a family member or caregiver so that person never has to manage a sign-in. That answers the open question from the 8 Dec call ("email and password, or PIN and family code") and Block 11's "Sign-in, depends on the answer".
- The client called the family code "genius" on 8 Dec and asked to keep it.
- ADR 0003 turned down username and password because people reuse passwords. That risk is still real; this record says how we contain it rather than pretending it went away.
- The client asked that no personal information be collected. An email address is personal information. So the design keeps the email out of readable storage and makes it optional.
- There is no ODU mail service yet, and no money for paid services.

## Decision

### Two kinds of people in a family
- **The owner** signs in with their own sign-in: an email and password, or a "sign in with" provider (Google or Microsoft). One owner per family for now. The owner manages the family: shares the code, sets or changes the PIN, makes a new code, deletes the family.
- **Helpers** sign in with the family code and PIN, exactly as today (ADR 0003). They read and add tummy times and use the lessons. They cannot change the code, the PIN or the owner's sign-in, and cannot delete the family.
- **A family with no owner** (every family made before this change, and any family made with the code alone) works exactly as today: a code session can do everything, with the PIN asked again to delete. From such a session a caregiver can add an owner sign-in. It asks for the family PIN again, with the same check and the same lockout as deleting the family, so a sitter who has only the code, or a phone a parent signed in for them, cannot make themselves the owner. Adding the owner starts a fresh session on that phone, with a new token in a new cookie, rather than turning the code session into an owner session in place. From then on code sessions are helpers.
- The session row records which kind it is by whether it carries the owner's login (`sessions.login_id`). Rights are worked out on the server for each request, never sent from the phone.

### Owner sign-in: email and password
- **The email address is never stored in a form we can read back.** The server stores a keyed hash of it (HMAC-SHA-256 of the address after it is trimmed, put in Unicode NFC and lower-cased, in that order) to find the login. A database dump does not list anyone's email. The one thing we lose: the app cannot show "signed in as jo@…", and a reset mail goes to the address the person types, if its hash matches.
- **Password:** at least 15 characters and at most 128, no composition rules, checked against a list of common long passwords and against the app's own name and the email typed. Spaces and paste are allowed, so a short phrase works and password managers fill it. This meets NIST SP 800-63B-4 section 3.1.1.2 (15 characters for a password used alone, a blocklist, at least 64 allowed) and OWASP ASVS 5.0.0 V6.2.
- Stored as an Argon2id hash with the same settings as the PIN (ADR 0003 "As built").
- Five wrong passwords lock that login for 15 minutes, counted and locked in one database statement, like the PIN. An unknown email costs one full Argon2id check against a dummy hash, so its answer and its timing match a wrong password. One difference is kept on purpose: once a login is locked, its email answers "locked, wait" (429) while an unknown email still answers "wrong email or password" (401). The real owner needs to know they are locked out and should wait, so we accept that five wrong tries tell a prober an address has a login (threat model row 7b). The same lock means anyone who knows the email can keep the owner out by trying five wrong passwords every 15 minutes; helpers still get in with the code, and we accept that for the pilot (row 7i). Sign-in is limited to 10 a minute per network address, which slows both.
- **Changing the password** asks for the current one and signs out the owner's other phones; the phone that changed it stays signed in.
- **Forgot password:** the person types their email. If a login matches, a link with a random 256-bit token goes to that address; the server keeps only the token's SHA-256 hash, the link works once and for 30 minutes, and using it ends every session of that login. The answer on screen is the same whether or not a login matched. **This is switched off until there is a mail service**: the mail goes through one seam (`sendMessage`), which writes to the server log in development and refuses in production until a mail server is configured (`SMTP_URL`). Until then the screen says to use the family code and PIN on a phone, and to ask the team for help.

### Owner sign-in: "sign in with"
- Google and Microsoft through OpenID Connect. Microsoft defaults to personal Microsoft accounts only (the "consumers" issuer); a school or work tenant needs its own issuer set in `MICROSOFT_ISSUER`. Both use `openid-client` (MIT), with the authorization code flow with PKCE, a state value and a nonce, kept in a short-lived, signed, HttpOnly cookie for the ten minutes the round trip takes.
- **We store only a keyed hash of the provider's account number** ("subject"), never the provider's email, name or picture. We ask the provider for `openid` only, so it does not send them.
- Each provider is **off until its client ID and secret are set** in the server's environment. Creating those clients means agreeing to Google's and Microsoft's developer terms in an account the lab controls; that is Devin's step, not code.
- **Apple is not built.** Sign in with Apple needs a paid Apple developer membership, and this project spends no money without a decision. The provider list is one file, so Apple is a small change once there is a membership.
- An owner can link a provider to an email login, or sign up with a provider alone. A provider-only owner has no password to forget; their recovery is the provider's.

### The family code, shared on purpose
- Every family still gets a 12-character family code at sign-up, made and hashed exactly as in ADR 0003.
- **A family made by an owner has no PIN until the owner turns on sharing** ("Share with a caregiver"), so the code alone opens nothing. `accounts.pin_hash` becomes optional for that reason. Signing in with a code whose family has no PIN gets the same answer, after the same dummy check, as a wrong PIN.
- **Setting or changing the PIN** (owner only) signs out every helper phone, whether it is the first PIN or a new one, so helpers sign in again with the PIN the owner shares.
- **The owner can see the code again.** The server keeps the code encrypted (AES-256-GCM from Node's built-in `node:crypto`, a fresh random 96-bit nonce each time, the family ID bound in as associated data), and only an owner session can ask for it. The key is derived from the existing server secret with HKDF, so there is no new secret to keep. We write no cipher of our own; this is the standard library used as documented. Families made before this change have no stored copy, so their code still shows only once, as today.
- **"Make a new code"** (owner only) replaces the code and signs out every helper phone at once. That is also how an owner removes one helper: helpers have no names, so they are signed out together and the owner shares the new code with the people who should keep access.

### Other rules
- **Deleting the family** (owner only) asks for the password again. A provider-only owner must have signed in within the last 10 minutes, else they are sent to sign in again first.
- New audit event types: `owner_added`, `password_changed`, `password_reset`, `code_rotated`, `pin_set`, `identity_linked`. Like the others they hold a type, a time and an account ID, nothing else.
- Every new table goes through the account-scope helper or, before sign-in, through `credential-store.ts`, and the guard test covers them.
- Sign-up with an email that already has a login says so. That tells a guesser the address is registered here. We accept that until mail exists, because the alternative ("check your inbox") needs mail; sign-up is rate limited per network address (20 an hour) to slow guessing. When mail is configured, sign-up changes to "we sent you a link", which reveals nothing.

## Options not taken
- **Store the email encrypted** so the app can show it and mail the owner unprompted. A dump plus the key would list every email; we have no reason to mail anyone unprompted, so the hash is enough.
- **Email one-time codes instead of passwords** (Block 11's original idea). Needs mail for every sign-in, not just recovery. With no ODU mail service, nobody could sign in. Can be added behind the same seam later.
- **Several owners per family.** Two parents may each want their own sign-in. Doing it safely needs invitations, which need mail. One owner plus helpers covers the family; reopen when mail exists.
- **Helpers with their own names or sign-ins.** Defeats the point Devin asked for: helpers never manage a sign-in.
- **An auth service (Auth0, Clerk, Firebase, Supabase Auth).** Paid tiers or data on outside servers, which ODU hosting and the no-personal-data request both argue against.
- **Passkeys.** The best option on paper, and a good next step. Not now: caregivers' phones and the grandparents sharing them vary, and passkeys need careful recovery design. The seam allows them later.

## Consequences
- Email logins carry the password-reuse risk ADR 0003 avoided. The 15-character rule, the blocklist, lockout and rate limits contain it; the family code path is still there for anyone who wants no password.
- Without mail, a forgotten password can only be recovered by the team. That is a support cost until ODU mail exists.
- The code becomes something the server can decrypt for owners. A database dump alone still gives nothing; a dump plus the server secret gives codes, which still need the PIN.
- Rights now differ by session. Every family-changing route checks them, and tests cover each route as owner, helper and no-owner family.

## As built (Block 11 API)
What changed from the plan above while building it, and why:
- **The reset link puts its token after `#`, not `?`** (`/reset-password#token=...`). The fragment never reaches a server log or another site's Referer header.
- **A failed sign-in says one thing for a wrong password and an unknown email:** "Those sign-in details are not right." Both take the same time. After 5 wrong tries a registered email is locked for 15 minutes and says so (429 `account_locked`), which tells a prober the address has a login. That is an accepted risk, so the real owner knows to wait (threat rows 7b and 7i).
- **A helper gets 403 for "sign out everywhere".** It would sign the owner out too.
- **Password rules as coded:** 15 to 128 characters counted as letters, not bytes; refused if it is on the common-password list (4,741 entries of 15+ characters from SecLists), is one character repeated, contains the app's or lab's name, or contains the email address or its part before the @ (when that part is 4+ letters).
- **A first sign-in with Google or Microsoft makes a new family with that person as owner**, the same as an email sign-up. Linking a provider to an existing owner is a separate, signed-in step.
- **Redirect addresses are checked like any response:** a path on the app, an `https` address, or `http` only for `127.0.0.1` or `localhost` (the tests' stand-in issuer).
- **The daily cleanup removes reset links once they are used or have run out.** There is no reason to keep a dead one.

## Reopen if
- ODU mail is set up (turn on reset mail, change sign-up to "we sent you a link", consider invitations for a second owner).
- The client or the IRB asks for no email at all (turn email logins off; providers and the code still work).
- The lab gets an Apple developer membership (add Apple).
- Clinics want to issue codes to families themselves.

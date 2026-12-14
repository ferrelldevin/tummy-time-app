# Block 11: Owner sign-in on the server

This chapter explains the server half of ADR 0014: a family can now have one **owner** who signs in with an email and password, or with Google or Microsoft, and shares the family code with helpers so they never manage a sign-in. Families who keep the family code alone see no change. The screens are in the next chapter.

Read [chapter 4](04-sign-in-and-sessions.md) first: this block reuses its sessions, lockout and cross-site check, and only adds a second way in.

## 1. What was built

| Piece | Where | What it is |
|---|---|---|
| New tables | `apps/api/src/db/schema.ts`, `drizzle/0002_owner_sign_in.sql` | `logins`, `login_identities`, `password_resets`; `accounts.code_encrypted`; `sessions.login_id`; `accounts.pin_hash` may now be empty |
| Keys | `apps/api/src/auth/keys.ts` | Four separate keys derived from the one server secret (HKDF), the email and provider lookups, and the family code's encryption |
| Password rules | `apps/api/src/auth/password-rules.ts`, `common-passwords.ts` | 15 to 128 characters, not on a list of common long passwords, not the app's name, not the email |
| Password check | `apps/api/src/auth/password-check.ts` | The PIN lockout again: 5 wrong, 15 minutes locked, the same work for an unknown email |
| Mail | `apps/api/src/auth/mail.ts` | Sends the reset email through `SMTP_URL`. Off when it is not set |
| Google and Microsoft | `apps/api/src/auth/oidc.ts` | The round trip to the provider, with openid-client doing every check |
| Owner routes | `apps/api/src/auth/owner-routes.ts` | Sign-up, sign-in, add an owner, forgot and reset, change password, show and rotate the code, set the PIN, provider start and callback |
| Roles | `apps/api/src/auth/sessions.ts` | `owner`, `helper` or `family`, worked out from the session |
| Redirect routes | `apps/api/src/http/api-rules.ts` | `redirect: true` and `redirectResponse()`: a route that answers 303, with its address checked like any response |
| Daily cleanup | `apps/api/src/db/maintenance.ts` | Also removes reset links that were used or ran out |
| Settings | `apps/api/src/auth/config.ts`, `.env.example` | Seven optional settings, each feature off until both halves of its pair are set |

The three roles decide what a session may do:

| Role | Who | May |
|---|---|---|
| owner | Signed in with the email and password, or with a provider | Everything: see and share the code, set the PIN, rotate the code, change the password, delete the family |
| helper | Signed in with the family code, in a family that has an owner | Use the log and lessons. Nothing above |
| family | Signed in with the family code, in a family with no owner (every family before this block) | What a family could always do, including deleting with the PIN. Can add an owner sign-in, also with the PIN |

## 2. Why it is built this way

**Why keep the family code at all?** Devin asked for both: an owner who signs in properly, and a code a grandparent or sitter can type without making an account. The code was already the safest part of the app (no names, nothing personal). The owner sign-in sits beside it, not in place of it.

**Why store the email only as a keyed hash?** The data map says "no readable email addresses". To sign in, the server only needs to find the login for the address typed, so it keeps `HMAC(key, email)`. A database dump does not list anyone's address. The cost: the server cannot email anyone first. A reset mail goes to the address the person types, if its hash matches a login.

**Why 15 characters?** NIST SP 800-63B-4, section 3.1.1.2: a password used as the only factor must be at least 15 characters. No rules about digits or symbols, which make passwords worse, not better. Instead a list of common long passwords is refused (built from SecLists by `scripts/make-common-passwords.mjs`).

**Why encrypt the family code?** Before this block the code was shown once and only its keyed hash kept. An owner now needs to see it again to share it. AES-256-GCM, with the family's ID as "additional data", so a stored code copied into another family's row does not open.

**Why derive four keys?** One secret (`CODE_LOOKUP_SECRET`) used for four jobs would tie them together: a leak of one use would leak them all. HKDF makes a separate key per job from the same secret, so nothing new has to be set on the server.

**Why openid-client?** The repo rule is "never write your own cryptography". A "sign in with" round trip has many checks (state, nonce, PKCE, the ID token's signature, issuer, audience, expiry). openid-client is a certified OpenID Connect library and does all of them. The server asks only for `openid`: the provider's account number, never the person's email, name or picture.

**Why is everything off by default?** Google and Microsoft each need a client ID made in Devin's own developer account, which means accepting their terms. Mail needs a mail service. None of that is ours to do, so each piece waits for its settings and the app works without them. Apple is parked because it needs a paid developer membership.

**Why does a helper get a 403 for "sign out everywhere"?** It would sign out the owner too. Only the owner may do that.

**Why does adding an owner ask for the PIN again?** The owner can delete the family, make a new code and change the PIN. Before this block, deleting needed the PIN typed again. Without the PIN, anyone holding a phone that was left signed in could make themselves the owner and then delete the family with no PIN at all. So adding an owner runs the same PIN check as deleting: the same count of wrong tries, the same lock and the same answers.

**Why does the phone get a new token when it becomes the owner?** Every sign-in ends the old token and starts a new one (`startSession` in `routes.ts`), so a token someone else saw or planted earlier never gains new rights. Becoming the owner is a sign-in in that sense, so it does the same.

## 3. The steps, in order

1. ADR 0014, the data-map rows and the threat-model rows, in their own pull request for Devin's OK (the repo rule: change the map first).
2. Shared request and answer shapes in `packages/shared/src/owner.ts`, so the web app and the API check the same things.
3. The schema, then `pnpm db:generate --name owner_sign_in` to write the migration. The data-map rows moved into "On the server (database)" in the same change, so the data-map test checks them.
4. `keys.ts`, `password-rules.ts` and the common-password list.
5. The credential store and the account scope: new queries, each one either filtered by the account or listed in the guard test's allowlist with its reason.
6. The password check, the mailer, the provider module.
7. The routes, then `/api/me` and `DELETE /api/me` updated for the three roles.
8. Tests, in four files:
   - `test/auth/owner.test.ts`, the owner routes: sign-up, sign-in and its lockout, sharing the family code, adding an owner (the PIN check and the new token), forgot password and reset, changing the password and deleting the family.
   - `test/auth/owner-rules.test.ts`: the derived keys, the password rules, the sign-in settings and the redirect routes.
   - `test/auth/providers.test.ts`, the provider round trip against a stand-in issuer (`fake-issuer.ts`): starting and finishing a sign-in, each way the round trip can fail, linking a provider to an owner, and deleting a family whose owner has no password. Some cases run as a table with `it.each`, so the runner counts more tests than the file has `it` lines.
   - `test/db/cleanup.test.ts`: one more case, the cleanup removes reset links that were used or ran out of time and keeps one still open.

## 4. How would I build it myself?

The order above is the order to follow. Two things are easy to get wrong:

- **The reset link goes in the address's `#fragment`** (`/reset-password#token=...`). The part after `#` never reaches a server log or another site's Referer header. The page reads it and posts it.
- **Same answer, same work.** Sign-in with an unknown email still runs one Argon2id check (`verifyDummy`), so an attacker cannot tell from the time taken which emails have a login. Forgot-password answers `{ sent: true }` whether the email exists or not, and waits for neither the reset row nor the email: both happen after the answer, so a known email does the same work in the request (one lookup) as an unknown one.
- **Only one reset link at a time, even with a double tap.** Because the reset row is written after the answer, two taps can start two writes at once. Each would delete the old rows (none yet) and insert its own, leaving two working links. `createReset` first locks the login's row (`SELECT ... FOR UPDATE`, drizzle's `.for("update")`), so the second write waits for the first, then deletes it. `useReset` takes the same lock first and removes the login's other links once one is used. A unique index on `login_id` would also work, but needs a migration and makes the second write fail instead of replacing the first.

## 5. How do I open it and follow along?

Runs in: Git Bash (or PowerShell)
```bash
pnpm install
pnpm db:up
pnpm db:migrate
pnpm --filter @tummy/api exec vitest run test/auth/owner.test.ts test/auth/providers.test.ts test/auth/owner-rules.test.ts
```

Open `apps/api/test/auth/fake-issuer.ts` beside `apps/api/src/auth/oidc.ts`: the stand-in issuer shows exactly what Google or Microsoft would send back, and the tests in `providers.test.ts` change one thing at a time (state, nonce, audience, cookie, time) to show each check failing.

To try Google for real you would need a client ID from the Google Cloud console, with `https://<your app>/api/auth/providers/google/callback` as its redirect address, in `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`. That needs Devin's account and his OK.

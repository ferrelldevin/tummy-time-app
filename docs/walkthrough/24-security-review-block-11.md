# Checking the owner sign-in: the Block 11 security review

Block 11 added the owner's sign-in (email and password, or "sign in with" Google or Microsoft), password change and reset, helper names, and the family PIN and code. Before more is built on top of it, it was read against OWASP ASVS 5.0.0, the checklist the lab uses for security. This chapter is what the review found and how each finding was fixed. Read chapter 15 (owner sign-in, server) and chapter 16 (owner sign-in, screens) first.

**Where this stands.** API, shared and app unit tests, lint and types pass. Nothing here has run on a real server or a real phone; the list of what still needs one is in `docs/security-review-stage-b.md`, "Block 11".

## 1. What was built

| Change | Where |
|---|---|
| The owner is checked again before a new PIN, a new family code or linking a provider | `confirmOwner` in `apps/api/src/auth/owner-routes.ts`; ADR 0018 |
| Linking starts with a request, not a plain address | `POST /api/auth/providers/:provider/link`; `apps/web/src/pages/account/LinkProviders.tsx` |
| The "Your password, to confirm" field and its rules, shared by three screens | `apps/web/src/pages/account/confirm-owner.tsx` |
| One new error code, `password_needed` | `packages/shared/src/api-error.ts`, `apps/api/src/http/api-rules.ts` |
| Passwords and PINs put in one Unicode form before hashing | `normalizeSecret` in `apps/api/src/auth/pin-hash.ts` |
| Mail always asks for encryption; a mail address that turns it off is refused | `apps/api/src/auth/mail.ts`, `apps/api/src/auth/config.ts` |
| More fields hidden from logs | `REDACT_PATHS` in `apps/api/src/logging.ts` |
| The `caregivers` table joins the account-scope guard | `apps/api/test/account-scope-guard.test.ts` |
| The findings, item by item | `docs/security-review-stage-b.md`, "Block 11" |

## 2. Why this way

**Check again only when it has been a while.** Deleting the family always asks an owner with a password for it, and asks an owner with no password to have signed in within 10 minutes. The three new checks use the 10-minute rule for everyone, because, unlike deleting, they can be changed back. Right after sign-up the owner sets a PIN at once, and asking for the password a second time in one minute would only teach people to ignore the question. After 10 minutes, a phone left on a table is the risk, so the password is asked.

**Ask on the same screen, after the server says so.** The app does not guess whether the sign-in is old. It sends the request; if the server answers `password_needed`, the screen shows the password field, moves focus to it, and the next try sends it. The server is the one place that knows the sign-in time, so the phone cannot get it wrong.

**A password never goes in an address.** Linking used to start with a link (`GET .../start?mode=link`). Addresses end up in server logs, browser history and the Referer header, so a password cannot go there. Linking became a button that sends a POST with the password in the body; the server answers with the provider's address and the app goes there. The old address now always answers "not allowed", so a page that still links to it cannot skip the check.

**The round trip belongs to the session that started it.** The first version checked the password, then trusted whichever owner cookie came back from Google. The independent review showed the hole: start linking from your own fresh family (no password needed), then swap in a stolen owner cookie before coming back, and your Google account is linked to someone else's sign-in. Now the signed round-trip cookie carries the starting session's ID hash, and the callback compares it. Checking at the start is not enough when the end can be finished by someone else.

**"Sign in again" must bring back the same person.** For an owner with no password, the proof is a fresh Google or Microsoft sign-in. The second review noticed that the button was an ordinary sign-in: pick a different Google account and the phone would move to that account's family while this family's log stayed on it. So signing in again got its own mode. It needs the owner's session to start, the round trip is tied to it, and at the end the account must be the same owner. Anything else is answered "that is not the account that manages this family" and nothing changes.

**Wrong confirm passwords count toward the lockout.** Otherwise the confirm field would be a way to guess the password without ever being locked out.

**One Unicode form for secrets.** "é" can be one character or "e" plus an accent mark. Two phones can send the same word in different forms, and the owner would be told the password is wrong. NFC puts both in one form. Nothing else is changed (no trimming, no lower-casing), as ASVS 6.2.8 asks.

**Refuse a bad setting at start-up.** A mail address like `smtp://...?ignoreTLS=true` would send reset links in clear text. The server now refuses to start with one, and always asks the mail server to switch to encryption. Failing loudly at start-up is better than a quiet leak later.

## 3. Steps in order

1. Read each Block 11 route and screen against the ASVS chapters on passwords (V6), sessions (V7), communication (V12) and logging (V16). Wrote down each gap with a level.
2. Small fixes first, each with a test: NFC (two tests fail if it is taken out), mail settings (the start-up check refuses every setting but a short allowed list), log redaction (a test logs the owner's email, name and passwords on purpose and checks they are hidden, with a canary that shows them when redaction is off; another runs a real sign-up to reset at trace level and looks for every secret in every line), the guard table.
3. The re-check: tests first in the API for the three actions (fresh sign-in passes, old sign-in gets `password_needed`, a wrong password gets 401 and counts toward the lockout, a provider-only owner gets `sign_in_again`), then `confirmOwner` and the new link route.
4. The screens: `useOwnerConfirm` and `ConfirmPasswordField`, used by the PIN form, Make a new code and Link. App tests check the field appears, takes focus, passes axe, shows the empty and wrong-password errors, and sends the right body.
5. ADR 0018 records the decision and what was not done.
6. Two independent reviews (code and security) of the change. They found the round trip could be finished with another session (fixed, with a test that fails when the check is taken out), the mail list should allow rather than refuse, the cancel button kept the password field, two Link buttons could start two round trips, and an owner with no password was told to sign in again with no button to do it. All fixed with tests. A second review of those fixes found that "sign in again" with a different account could move the phone to another family; it now lets only the same owner back in (tested, and the test fails when the check is taken out). One was left for Devin: for an owner with no password, a fresh provider sign-in can be one tap.

## 4. Build it yourself

For any action that changes who can get in, ask "what if someone else is holding this phone?" Keep the rule on the server, return a clear error code when more proof is needed, and let the screen react to that code instead of guessing. Never put a secret in a URL. And count every way of trying a password toward the same lockout.

## 5. Run it

```
pnpm install
pnpm build:shared
cd apps/api && npx vitest run test/auth
cd ../web && npx vitest run src/pages/account
```

## 6. What is not done

- For an owner with no password, "sign in again" can be one tap when the browser is still signed in to Google or Microsoft (M2). Devin decides between asking the provider for a fresh sign-in every time or a stored mark on fresh sign-ins.
- Removing a linked provider. It needs a route and a new audit type, which is a data map change for Devin.
- Audit events do not say which way someone signed in, and refused owner actions are not recorded (L2, same reason).
- Helpers can edit and delete log entries, but ADR 0014 says read and add (L5). Devin decides which one changes.
- Nothing has run against real Google, Microsoft or ODU mail servers.

Written with AI assistance. Waiting for review by Devin Ferrell.

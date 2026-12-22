# 0018: Confirm it is the owner before changing the family's ways in

Status: Accepted (Dec 14, 2026). The pull request that adds this record merged into `main`, which was the condition this record set. Builds on ADR 0014; changes how three of its owner actions start. Nothing new is stored.

## Context
- ADR 0014 lets the owner set or change the PIN, make a new family code, and link a "sign in with" provider to their sign-in. Each one checked only that the phone held an owner session.
- The Block 11 security review (`docs/security-review-stage-b.md`, "Block 11") found that a phone left signed in, or a session cookie taken from one, was enough to do all three. Each one changes who can get in: a new PIN or code hands the family to whoever learns it, and a linked provider is a new way in to the owner's own sign-in that outlives a password change. ASVS v5.0.0-7.5.1 (Level 2) asks for full re-authentication before changing account details that affect how someone signs in.
- Deleting the family already asked again: always the password for an owner who has one, or a sign-in in the last 10 minutes for an owner with no password (ADR 0014).
- Linking started with a plain address (`GET /api/auth/providers/:provider/start?mode=link`). A password cannot go in an address (logs, history, Referer), so asking for one there was not possible.

## Decision
- **Three owner actions confirm it is the owner first:** setting or changing the PIN, making a new family code, and starting to link a provider.
- **Within 10 minutes of signing in, nothing more is asked.** The sign-in is the proof, as for deleting (`RECENT_SIGN_IN_MS`). This keeps the first set-up, right after sign-up, one step.
- **After that, the owner types their password** in the same request (`password`, optional in each body). A wrong one counts toward the same lockout as a sign-in (five wrong, 15 minutes), and the answer is the same "not right" as a sign-in.
- **Without it, the API answers `password_needed` (403).** The app then shows a "Your password, to confirm" field on the same screen and sends it on the next try. Nothing changes on a refused try.
- **An owner with no password** (provider only) gets `sign_in_again` (403) instead and signs in again, as for deleting. A password sent by such an owner is refused (400).
- **Linking starts with `POST /api/auth/providers/:provider/link`.** It confirms the owner, starts the round trip, sets the round-trip cookie and answers `{ location }`; the app sends the phone there. The old `GET .../start?mode=link` always answers "not allowed" now, for everyone.
- **The round trip is tied to the session that confirmed it.** The signed round-trip cookie holds that session's ID hash, and the callback links only when the same session comes back. Without this, someone could start linking from a fresh family of their own (no password asked), then finish the round trip with a stolen owner cookie in its place and add their own Google account to that owner's sign-in. The PR review found this; a test covers it.
- **"Sign in again" only lets the same owner back in.** When the app asks an owner with no password to sign in again (to delete, or after the 10 minutes), the button starts `GET /api/auth/providers/:provider/start?mode=again`. It needs that owner's session and ties the round trip to it, like linking. At the callback, the provider account must belong to the same owner login. If someone picks a different Google or Microsoft account, nothing changes and no family is made (`?signin=other-account`); the phone keeps its sign-in and its copy of the log. Before this, "sign in again" was an ordinary sign-in, so another account could land the phone in another family, or a new one, with this family's log still on it. The second review found this; tests cover it.
- **Not changed:** linking does not sign out other phones. It adds a way in and takes none away; a password change still signs out every other owner phone (ADR 0014).

## Considered
- **Always ask for the password**, even right after sign-in, as deleting does for an owner with a password. Safer by a few minutes, but the first set-up would ask for the password twice in a row (sign-up, then the PIN). Deleting cannot be undone; a new PIN or code can be changed back, so the 10-minute rule is kept for these three.
- **A one-time code by email** instead of the password. Needs the mail service, which is still off.

## Consequences
- A stolen or borrowed owner session older than 10 minutes can no longer change the PIN or code or add a provider without the password.
- One more error code (`password_needed`) and three request bodies gain an optional `password`. Old app builds that send no body to "Make a new code" get a 400 until they update; there are no installed builds outside the team.
- For an owner with no password, "sign in again" can be one tap if the phone's browser is still signed in to Google or Microsoft, so the 10 minutes it gives are weaker proof than a password. Fixing it means either asking the provider for a fresh sign-in on every "sign in with" (more typing for everyone) or a stored mark on sessions started by a fresh sign-in (a data map change). Devin's call; the same gap already applied to deleting.
- Passwords and PINs are now put in one Unicode form (NFC) before hashing. A password saved earlier from text in another form would no longer match. No real passwords are stored yet (no server is running outside the team), so nothing needs moving.
- Removing a linked provider, and audit events that say which way someone signed in, are still open; both need new stored values, so they wait on a data-map change (see the security review's open items).

## As built
- Server: `confirmOwner` in `apps/api/src/auth/owner-routes.ts`; bodies in `packages/shared/src/owner.ts` (`familyPinBodySchema`, `familyCodeRotateBodySchema`, `providerLinkBodySchema`).
- App: `apps/web/src/pages/account/confirm-owner.tsx` (the field and its rules), used by the PIN and new-code sections of Share and by `LinkProviders.tsx` on Account.
- Signing in again: the `again` mode in `apps/api/src/auth/oidc.ts` and the start route and callback in `owner-routes.ts`; `providerStartUrl(provider, again)` in `apps/web/src/pages/account/owner-shared.tsx`.
- Tests: `apps/api/test/auth/owner.test.ts` ("needs the owner's password once the sign-in is 10 minutes old", lockout), `apps/api/test/auth/providers.test.ts` ("confirming it is the owner before linking", "signing in again as the owner already on this phone"), `apps/web/src/pages/account/owner.test.tsx`.

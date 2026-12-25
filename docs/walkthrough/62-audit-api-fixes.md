# Audit follow-ups in the API: the reset link is checked before the hash, and two missing tests

A read-only security audit of the API listed a few small items. This chapter covers the ones that need no new stored field, change nothing a user sees, and need no new decision in the threat model or an ADR:

- **Low (L1):** `POST /api/auth/password/reset` hashed the new password with Argon2id before it looked at the reset link, so a made-up link cost the server a full hash.
- **Low (L4):** ADR 0014 and threat row 7f say every owner-only route is tested with a phone of a family that has no owner (signed in with the family code only). That test did not exist.
- **Low (L5):** the cross-site request (CSRF) test sent only the first sign-in routes.

A fourth item, the sign-in rate limit being counted per route instead of once per address (audit M3), was **not** changed. Section 5 says why.

**Where this stands.** One server change (the order of two steps in one route), one new read-only database query, and tests. No words on screen, no stored fields and no limits changed. Checked with the full API unit tests against a real PostgreSQL database, types, lint and formatting. Not tried on a real server.

## 1. What was built

| Item | Change | Where |
|---|---|---|
| L1, reset link before hash | A cheap look-up of the link (known, unused, in time) runs first. Only then is the new password hashed. The locked, one-use step that follows is unchanged | `apps/api/src/auth/owner-routes.ts`, `apps/api/src/auth/credential-store.ts` (`isResetUsable`) |
| L1 test | Counts the hashes: a made-up, expired or used link causes none; a good link causes exactly one | `apps/api/test/auth/owner.test.ts`, `apps/api/test/auth/helpers.ts` (the counting hasher now counts `hash` too) |
| L4, no-owner family | A family-code-only session is sent to every owner-only route and must get 403 `forbidden`, with nothing changed | `apps/api/test/auth/owner.test.ts` |
| L5, CSRF coverage | The test collects every route the app registers (an `onRoute` hook) and sends each state-changing one from another site, on top of the hand-written list | `apps/api/test/auth/csrf.test.ts` |
| Threat row 5 | Says the test now takes its list from the app's own routes | `docs/threat-model.md` |

## 2. Why this way

### Checking the link before the hash

Argon2id is slow and uses a lot of memory on purpose (about 46 MiB per hash here), so that stolen password hashes are hard to crack. That cost is a risk on any route that anyone can call without signing in: each request makes the server do expensive work. The reset route hashed first and only then asked the database whether the link was real. Anyone could post a well-formed made-up token and get a full hash for free, up to the rate limit.

The root cause is the order of two steps, so the fix is the order. A new store method, `isResetUsable(tokenHash, now)`, runs one indexed `SELECT`: is there a row with this token hash that is unused and not expired? If not, the route answers 400 `invalid_link` at once, the same answer as before. If yes, the password is hashed and `useReset()` runs as before.

Two things stay the same on purpose:

- **The token is never compared directly.** Like `useReset()`, the look-up uses the SHA-256 of the token, and the database finds the row by that hash. There is no string comparison of secrets in our code, so there is nothing to time.
- **`useReset()` still checks everything again under the login's lock.** Between the cheap look and the real use, another request could use or replace the link. The cheap look is only a filter; the locked step is still what makes a link work once.

The weak-password check still comes first, so a weak password with any link still answers `weak_password`, as it did. The audit also suggested answering 404 when mail is off. That would change what the route answers, so it was left out.

### Testing the no-owner family

A family made with the code alone has no owner. Its phones get the role `family`, not `owner` and not `helper`. The server code (`requireOwner`) refuses anything but `owner`, and it is correct. But only helpers were tested. A later change that wrote `role !== "helper"` instead of `role === "owner"` would let any code holder in an ownerless family read or change the code, and no test would fail. The new test closes that gap: it sends the family session to reading the code, setting a PIN (with and without a password), making a new code (with and without a password) and changing the password, expects 403 `forbidden` from each, then checks that no event was written and the old code and PIN still sign in. Linking a provider was already tested this way in `providers.test.ts` ("only lets the signed-in owner start linking").

### Building the CSRF list from the app

The cross-site check is one global hook, so every route already has it. The test is what proves that, and a hand-written list goes stale as routes are added. Fastify calls an `onRoute` hook for every route as it is added. Routes are added when the app first starts, which happens on the first request, so a hook added right after the app is built sees them all. The test fills in path parameters (`:provider` becomes `google`, `:id` a made-up UUID), skips `GET`, `HEAD` and `OPTIONS`, and adds each route not already in the hand-written list. The hand-written list stays, because its routes carry real-looking bodies (a correct PIN for delete, for example), which shows that even a request that would succeed is refused.

A separate test checks that the collected list holds known routes from each area (owner sign-in, reset, family, logs, caregivers, study). Without it, a hook that collected nothing would let the main test pass while checking almost nothing.

This file now sends about 30 routes under 7 kinds of bad headers. That passes the general limit of 300 requests a minute, so this one file gives its test app a higher general limit. It does not test rate limits; the real limits have their own tests.

## 3. The steps, in order, old -> new

1. `test/auth/helpers.ts`: old, the counting hasher counted `verify` and `dummy`. New, it counts `hash` too.
2. `test/auth/owner.test.ts`: new test "checks the link before it hashes the new password". Run on the old route: it fails with `expected 1 to be +0`, one hash for a made-up link.
3. `src/auth/credential-store.ts`: new `isResetUsable()`. `src/auth/owner-routes.ts`: old, `hash` then `useReset`. New, `isResetUsable` (400 `invalid_link` if not), then `hash`, then `useReset`. Run: the test passes, and so do all the older reset tests (one use, 30 minutes, newest link wins, two asks at once).
4. `test/auth/owner.test.ts`: new test "a phone of a family with no owner ... is refused by every owner-only route". It passes on the old code too: it is coverage, not a bug fix.
5. `test/auth/csrf.test.ts`: the `onRoute` hook, `fillParams`, the merged route list and the list check. It passes on the old code too, for the same reason.
6. `docs/threat-model.md` row 5: one clause on the new test.

## 4. Build it yourself, and run it

The API tests need PostgreSQL. They never skip: with no database, the whole run fails. Set up `.env` from `.env.example` and make the database users as `docs/runbook.md` says (`infra/db/init-roles.sh`). Then, in the repo folder:

```
pnpm install --frozen-lockfile
pnpm build:shared
pnpm --filter @tummy/api test
pnpm typecheck
pnpm lint
```

To run only the tests from this chapter:

```
pnpm --filter @tummy/api exec vitest run test/auth/owner.test.ts test/auth/csrf.test.ts
```

To see the reset test fail, move the `isResetUsable` check in `owner-routes.ts` below the `hash` line and run `owner.test.ts` again.

## 5. Left for a decision

- **Sign-in limit per route, not per address (audit M3).** Each route with the sign-in limit gets its own 10-a-minute count per address, so one address can make several times the Argon2id work that threat rows 1 and 15b describe. Sharing one count needs a choice the threat model does not make: which routes share it. The rows say "sign-in is limited to 10 a minute per network address" and do not list routes. Open questions: does the cheap `sign-in/start` count (if it does, a household gets 5 sign-ins a minute, not 10)? Do owner actions that check a password or hash a PIN (delete, change password, set PIN, new code, reset, forgot) share the sign-in count? Do the provider start and callback routes? The same question applies to the sign-up limit. The route list needs Devin's call before the code changes.
- **No mail, no reset route.** The audit suggested a 404 from the reset route while mail is off. That changes an answer, so it is not done here.

## Credits

No new libraries or assets.

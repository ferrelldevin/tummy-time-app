# Tapping Log while sign-in finishes: the screen follows the session

A person who pressed "Sign in" on "Sign in with a family code" and tapped the Log tab before the app moved there by itself could end up on Welcome, signed in, with "Who is using this phone?" never showing (issue #110). Now the Log screen follows the session: signed out it shows Welcome in its own place, and the moment the session says "signed in" it shows "Who is using this phone?" (or the Log) by itself.

**Where this stands.** A bug fix with tests. No words changed, no stored fields, no server code. Checked with the web unit tests (two new ones that fail on the old code and pass on the new), lint and types. The two new browser tests and the changed demo nav check are written but were not run here; they run in CI.

## 1. What was built

| Change | Where |
|---|---|
| A signed-out Log (and the other sign-in screens) shows Welcome, or Signed out, in place, instead of sending the phone to `/welcome` or `/signed-out` | `apps/web/src/pages/account/RequireSignIn.tsx` |
| Two unit tests that reproduce the race | `apps/web/src/pages/account/sign-in-log-race.test.tsx` |
| Two browser tests that tap Log while the sign-in is held back | `apps/web/e2e/account.spec.ts` |
| The demo nav check now expects the Log tab to stay marked on the signed-out Log | `apps/web/e2e-demo/nav.spec.ts` |

## 2. Why this way

### What happened

Signing in with a family code runs four steps in `SignIn.tsx`: ask the server to sign in, delete the phone's old copy of the log, ask the server again who is signed in (`refresh()`), then go to `/log`.

Tapping Log in the middle opened `/log` while the phone was still signed out. `RequireSignIn` then drew `<Navigate to="/welcome" replace />`. That component does not move the phone while it is drawn. It moves it a moment later, in an effect that React runs after the screen is on the page. So the choice "signed out, go to Welcome" was made at one time and carried out at another.

If the server's answer to `refresh()` came in that gap, this happened, in this order:

1. The session became "signed in".
2. `SignIn.tsx` sent the phone to `/log`.
3. The old effect ran and replaced `/log` with `/welcome`.

Welcome does not look at the session, so nothing ever moved the phone back. It sat on Welcome, signed in. On a fast computer the gap is tiny, which is why the tests failed only now and then, on the slower WebKit phones in CI.

### The root cause

The screen at `/log` was decided once, by a redirect, instead of being worked out from the session every time it is drawn. `CaregiverGate`, which shows "Who is using this phone?", already follows the session. It just never got the chance, because the phone had already left `/log`.

### The fix

`RequireSignIn` now returns `<Welcome />` (or `<SignedOut />` after a sign-out) itself, at the same address. There is no second step to land late. When the session changes to "signed in", React draws `/log` again, `RequireSignIn` lets it through, and `CaregiverGate` shows "Who is using this phone?". It does not matter when the tap lands.

### What else changed because of it

Signed out, the address stays `/log` (or `/account`) while Welcome shows, so the Log tab in the bottom bar stays marked. That is the tab the person tapped. The demo nav check was updated to expect this. The `/welcome` and `/signed-out` pages still exist for the links that go to them.

### Why not hide the tab or block the tap

That would hide the symptom. Any other way of reaching `/log` during a sign-in (the back button, a second tap, a slow phone) would still hit the same gap.

## 3. The steps, in order, old -> new

1. Reproduced it first. A unit test signs in, holds back the server's answer to `refresh()`, taps Log, and lets the answer through at the moment the tapped screen is on the page. On the old code the phone ends on Welcome.
2. `RequireSignIn.tsx`, old:

   ```tsx
   return <Navigate to={signedOutReason ? "/signed-out" : "/welcome"} replace />;
   ```

   new:

   ```tsx
   return signedOutReason ? <SignedOut /> : <Welcome />;
   ```

3. Added a second unit test that opens the Log signed out, then lets the session turn to signed in with no new tap. It checks that "Who is using this phone?" shows and the address is still `/log`.
4. Added two browser tests in `e2e/account.spec.ts`. Each makes a family, then on a second phone holds back one answer with `page.route` (first the sign-in, then the session check), taps Log, lets it through, and expects "Who is using this phone?".
5. Updated `e2e-demo/nav.spec.ts`: on the signed-out Log, the Log tab is marked.

## 4. Build it yourself

- A redirect component such as `<Navigate>` acts in an effect, after the screen is drawn. If the state it was based on can change in between, it can act on old information. Prefer drawing the right screen from the current state.
- To test a race, control the order. The second unit test turns off React's test mode (`IS_REACT_ACT_ENVIRONMENT = false`) so React schedules work as in a browser, then uses a `MutationObserver` to release the held answer at the exact moment the tapped screen appears.
- Prove the test catches the bug: run it on the old code (it must fail), then on the new code (it must pass).

## 5. How to run it

```sh
pnpm install --frozen-lockfile
pnpm build:shared
pnpm --filter @tummy/web exec vitest run src/pages/account/sign-in-log-race.test.tsx
pnpm --filter @tummy/web test
pnpm lint
pnpm typecheck
```

The browser tests need the API and a test database (see `apps/web/playwright.config.ts`):

```sh
pnpm --filter @tummy/web exec playwright test e2e/account.spec.ts -g "tapping Log"
```

Written with AI assistance and reviewed by Devin Ferrell.

# Tapping Log while sign-in finishes: the screen follows the session

A person could press "Sign in" on "Sign in with a family code", then tap the Log tab before the app moved there by itself. Sometimes the phone ended up on Welcome, signed in, and "Who is using this phone?" never showed (issue #110). Now the Log screen follows the session. Signed out, it shows Welcome in its own place. The moment the session says "signed in", it shows "Who is using this phone?" (or the Log) by itself.

**Where this stands.** A bug fix with tests. No words changed, no stored fields, no server code. Checked with the web unit tests, lint and types. The new unit tests fail on the old code and pass on the new. The new browser tests and the changed demo nav check are written, but they were not run here; they run in CI.

**WebKit is not covered by a new test.** The issue asks for a test on WebKit at iPhone sizes. This change does not add one. The browser tests in `apps/web/e2e/` run in Chromium only, and no WebKit project was added there. On `main`, the demo browser tests (`playwright.demo.config.ts`) also run in Chromium only. The only WebKit run is CI's live demo check (`playwright.live.config.ts`, an iPhone 13 project), and it does not tap Log during a sign-in. The WebKit iPhone runs that first showed this bug came from the visual gate's tests on its own branch (pull request #94). So WebKit coverage of this exact path still waits on those runs, or on a WebKit project added later.

## 1. What was built

| Change | Where |
|---|---|
| A screen that needs sign-in shows Welcome, or Signed out, in its own place. It no longer sends the phone to `/welcome` or `/signed-out` | `apps/web/src/pages/account/RequireSignIn.tsx` |
| Sign out (and Delete) on Your account no longer also goes to `/signed-out`. "Signed out" is drawn once, in place, and takes focus once | `apps/web/src/pages/account/Account.tsx`, `SignedOut.tsx` |
| After sign-in (family code or email), the move to the Log replaces the history entry instead of adding one | `apps/web/src/pages/account/SignIn.tsx`, `OwnerSignIn.tsx` |
| A unit test that reproduces the race, and one that shows the Log follows the session | `apps/web/src/pages/account/sign-in-log-race.test.tsx` |
| A unit test that "Signed out" is drawn and announced once | `apps/web/src/pages/account/account.test.tsx` |
| Two browser tests that tap Log while the sign-in is held back | `apps/web/e2e/account.spec.ts` |
| The demo nav check now expects the Log tab to stay marked on the signed-out Log | `apps/web/e2e-demo/nav.spec.ts` |

## 2. Why this way

### What happened

Signing in with a family code runs four steps in `SignIn.tsx`:

1. Ask the server to sign in.
2. Delete the phone's old copy of the log.
3. Ask the server again who is signed in (`refresh()`).
4. Go to `/log`.

Tapping Log in the middle opened `/log` while the phone was still signed out. `RequireSignIn` then drew `<Navigate to="/welcome" replace />`. That component does not move the phone while it is drawn. It moves it in an effect, which React runs after the screen is on the page.

### Why the effect ran late

React Router wraps every change of address in React's `startTransition`. A transition is work React may do a little later, so the page stays responsive. Once a transition's screen is on the page, React does not run that screen's effects right away. It runs them in a later step of the browser's work. So there was a gap between "Welcome was chosen" and "the phone was sent to `/welcome`".

If the server's answer to step 3 came inside that gap, this happened, in this order:

1. The session became "signed in".
2. `SignIn.tsx` sent the phone to `/log`.
3. The old effect replaced `/log` with `/welcome`.

Welcome does not look at the session, so nothing moved the phone back. It stayed on Welcome, signed in. On a fast computer the gap is tiny. That is why the tests failed only now and then, on the slower WebKit phones in CI.

### The root cause

The screen at `/log` was chosen once, by a redirect. It was not worked out again from the session each time the screen was drawn. `CaregiverGate`, which shows "Who is using this phone?", already follows the session. It just never got its turn, because the phone had already left `/log`.

### The fix

`RequireSignIn` now returns `<Welcome />` (or `<SignedOut />` after a sign-out) itself, at the same address. There is no second step that can land late. When the session changes to "signed in", React draws `/log` again, `RequireSignIn` lets it through, and `CaregiverGate` shows "Who is using this phone?". When the tap lands no longer matters.

### What else changed because of it

- **The Log tab stays marked.** Signed out, the address stays `/log` (or `/account`) while Welcome shows, so the Log tab stays marked. That is the tab the person tapped. The demo nav check now expects this. The `/welcome` and `/signed-out` pages still exist for the links that go to them.
- **"Signed out" once, not twice.** Your account used to sign out and then go to `/signed-out`. With the fix, signing out already shows "Signed out" in place. The extra move drew the screen a second time, so focus moved twice and a screen reader read the message twice. The move is gone. The in-place "Signed out" moves focus to its heading itself (`focusHeading`), because no navigation happens to do it.
- **No double Log in the history.** If Log was tapped during the sign-in, the phone is already on `/log` when `SignIn.tsx` moves there. Adding `/log` again would make Back stop on the same screen. The move now replaces the current entry. In the usual case it replaces the sign-in form, so Back does not reopen a form that is already done.

### Why not hide the tab or block the tap

That would hide the symptom. Any other way of reaching `/log` during a sign-in, such as the back button, a second tap or a slow phone, would still hit the same gap.

## 3. The steps, in order, old -> new

1. **Reproduce it.** Wrote the race test, "a tap on Log just before the session answers still ends on the caregiver picker". It signs in and holds back the server's answer to `refresh()`. Then it taps Log and lets the answer through at the moment the tapped screen is on the page. On the old code the phone ends on Welcome. This is the only test that reproduces the race itself.
2. **Fix `RequireSignIn.tsx`.**

   Old:

   ```tsx
   return <Navigate to={signedOutReason ? "/signed-out" : "/welcome"} replace />;
   ```

   New:

   ```tsx
   return signedOutReason ? <SignedOut focusHeading /> : <Welcome />;
   ```

3. **Test that the Log follows the session.** Added "the Log opened signed out shows the caregiver picker once the session says signed in". It opens the Log signed out, then lets the session turn to "signed in" with no new tap. It checks that "Who is using this phone?" shows and the address is still `/log`. This is not the race. It checks the rule the fix relies on. It fails on the old code too, because there the Log had already gone to `/welcome`.
4. **Fix `Account.tsx`.** `done()` no longer calls `navigate("/signed-out")`. A unit test counts every "Signed out" heading put on the page, and every move of focus to one. It found two on the old code and finds one now.
5. **Fix `SignIn.tsx` and `OwnerSignIn.tsx`** (the email sign-in finishes the same way). Old: `navigate("/log")`. New: `navigate("/log", { replace: true })`. A unit test in `owner.test.tsx` checks that Back after an email sign-in skips the finished form.
6. **Browser tests.** Added two to `e2e/account.spec.ts`. Each one:
   - makes a family;
   - on a second phone, holds back one answer with `page.route` (the sign-in in one test, the session check in the other);
   - taps Log, and checks that Welcome shows at `/log`;
   - lets the answer through, and expects "Who is using this phone?", still at `/log`.

   The `/log` check fails on the old code every time, because the old code went to `/welcome`.
7. **Demo nav check.** Updated `e2e-demo/nav.spec.ts`: on the signed-out Log, the Log tab is marked.

## 4. Build it yourself

- A redirect component such as `<Navigate>` acts in an effect, after the screen is drawn. Under a transition that effect can wait. If the state it was based on changes in between, it acts on old information. It is better to draw the right screen from the current state.
- To test a race, control the order. The race test turns off React's test mode (`IS_REACT_ACT_ENVIRONMENT = false`), so React schedules work as it does in a browser. Then a `MutationObserver` releases the held answer at the exact moment the tapped screen appears.
- Make sure the test catches the bug. Run it on the old code, where it must fail. Then run it on the new code, where it must pass.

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

## 6. CI follow-up: two browser tests could not make a family

**What failed.** In CI, the phone-sized browser job failed on this branch with two tests timing out: `e2e/policy.spec.ts` ("no screen breaks the policy") and `e2e/update.spec.ts` ("by itself: never under a running timer"). Both stopped at the same step: after "Make my family code", the family code never showed. The same job passed on `main`, and a re-run failed the same way, so it was not bad luck.

**Why.** The API lets one network address make 20 sign-ups an hour (`DEFAULT_AUTH_RATE_LIMITS.signUp` in `apps/api/src/http/security.ts`). That protects a real server from someone filling the database with junk accounts. Each route keeps its own count in memory, so the count that matters here is `POST /api/auth/sign-up/finish`. In the browser tests every request comes from the same address, `127.0.0.1`. Counting the calls to that route in the phone suite:

| File | Sign-ups | Where |
| --- | --- | --- |
| `e2e/log.spec.ts` | 9 | its own `signUp` helper, once in each of 9 tests |
| `e2e/account.spec.ts` (on `main`) | 5 | `signUpWithKeyboard` in 3 tests, plus 2 direct `POST`s in the cross-site test (refused with 403, but the limit counts a request before that check) |
| `e2e/offline.spec.ts` | 4 | `signUp` in `offline-helpers.ts` |
| `e2e/policy.spec.ts` | 1 | clicks "Make my family code" itself |
| `e2e/update.spec.ts` | 1 | `signUp` in `offline-helpers.ts` |

That is exactly 20 on `main`: the suite was already at the limit. This branch adds two tests that each make a family, so the API answered the last two sign-ups with 429 ("too many requests"), and those two tests waited for a code that never came. Which two lose depends on which tests finish signing up last.

**The fix.** Do not raise the limit for everyone, and do not take tests out. Give the test API its own budget:

1. `apps/api/src/env.ts` reads an optional `AUTH_SIGN_UP_MAX` (a whole number above 0). A new function in `apps/api/src/http/security.ts`, next to the limits, `authRateLimits(env, nodeEnv)`, returns the normal limits when it is not set. When it is set and `NODE_ENV` is `test`, it changes only the number of sign-ups allowed; the one-hour window and the sign-in limit stay the same. When it is set and `NODE_ENV` is anything else, it throws an `EnvError`, so the API prints a plain message and refuses to start. A real server can never quietly run with a looser limit.
2. `apps/api/src/server.ts` calls `authRateLimits` right after reading the settings, before anything connects, and passes the result to `createAuth` (which already took `rateLimits`).
3. `apps/web/playwright.config.ts` sets `AUTH_SIGN_UP_MAX: "200"` for the API it starts, with a comment saying why. 200 leaves plenty of room for new tests.
4. Unit tests in `apps/api/test/env.test.ts`: without the setting every `NODE_ENV` gets 20 sign-ups an hour; under `test` the setting raises only the sign-up count; anywhere else the API refuses to start; and a value like `0` or `lots` is refused. They fail on the old code.

**Lesson.** A limit shared by a whole test suite is a hidden budget. When a new test breaks an old one that it never touches, look for something they share: an address, a port, a database row, a counter.

**Second lesson.** The first version put `authRateLimits` in `env.ts`, which then imported `security.ts`, which imports `@tummy/shared`. CI runs `pnpm db:migrate` (which loads `env.ts`) before it builds `@tummy/shared`, so the migration stopped with a missing-module error; it passed on my machine only because shared was already built. A file that early steps load must stay a leaf, so `env.ts` now imports only `zod`, and `apps/api/test/migrate-imports.test.ts` follows the migration's imports and fails if they ever reach `@tummy/shared`.

To check it:

```sh
pnpm --filter @tummy/api exec vitest run test/env.test.ts test/migrate-imports.test.ts
pnpm --filter @tummy/web exec playwright test --project=phone
```

Written with AI assistance.

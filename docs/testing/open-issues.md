# Open issues found by tests

Problems a test run showed in the app that are not fixed yet. Each says what was seen, where, and
what is not known. Delete an entry when its fix merges.

## Tapping Log while a family code sign-in is still finishing

- **Issue:** [#110](https://github.com/ferrelldevin/tummy-time-app/issues/110). Close it, and delete
  this entry, when the fix merges.
- **Seen:** twice on CI, both in WebKit: run 49460632138 (iPhone SE, `demo.spec.ts`, "the whole
  demo click path") and run 49475417659 (iPhone 13, `visual.spec.ts`, the sign-in walk). Each
  test pressed "Sign in" on "Sign in with a family code" and tapped the Log tab straight away.
  "Who is using this phone?" did not appear within 5 seconds. The same steps passed everywhere
  else, where the tap happened to land after the sign-in had finished.
- **Why it matters:** a person can do the same: press "Sign in", then tap Log before the app moves
  there by itself (`pages/account/SignIn.tsx` takes the phone to the Log once sign-in finishes).
  While it works, the button only changes its name to "Signing in...", so nothing stops the tap.
- **Not known yet:** whether the screen only came late or never came, and why. A first place to
  look: after the answer comes back, SignIn.tsx deletes the phone's copy of the log, refreshes
  the session and navigates, while the Log screen opened by the tap has already mounted signed
  out (`App.tsx`, `SignedInAsSomeone`, and `pages/caregivers/CaregiverGate.tsx`).
- **For now:** the demo tests no longer tap Log after signing in; they wait for the app to move
  there by itself, which is the usual path. That does not fix this; it only keeps this case out
  of tests that are about something else.
- **Owner:** the sign-in and caregiver screens, not the visual gate. A fix should come with a test
  that taps Log during the sign-in.

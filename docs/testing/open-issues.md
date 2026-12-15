# Open issues found by tests

Problems a test run showed in the app that are not fixed yet. Each says what was seen, where, and
what is not known. Delete an entry when its fix merges.

## Tapping Log while a family code sign-in is still finishing

- **Seen:** CI run 49460632138 (branch claude/visual-gate, commit f6ca4f7), WebKit iPhone SE,
  `apps/web/e2e-demo/demo.spec.ts`, "the whole demo click path". The test pressed "Sign in" on
  "Sign in with a family code" and tapped the Log tab straight away. "Who is using this phone?"
  did not appear within 5 seconds. Every other project passed the same steps, where the tap
  landed after the sign-in had finished.
- **Why it matters:** a person can do the same: press "Sign in", then tap Log before the app moves
  there by itself (`pages/account/SignIn.tsx` takes the phone to the Log once sign-in finishes).
- **Not known yet:** whether the screen only came late or never came, and why. A first place to
  look: SignIn.tsx deletes the phone's copy of the log and refreshes the session after the
  answer comes back, while the Log screen, opened by the tap, has already mounted signed out
  (`App.tsx`, `SignedInAsSomeone` and `pages/caregivers/CaregiverGate.tsx`).
- **For now:** the demo tests wait for the sign-in form to go before tapping Log, so they test the
  usual path. That wait does not fix this; it only keeps this case out of those tests.
- **Owner:** the sign-in and caregiver screens, not the visual gate. A fix should come with a test
  that taps Log during the sign-in.

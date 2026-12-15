# TeleTummy: definition of done
Built on the lab work standard. A piece of work is done only when every line in its section is true.

## Every feature
- Works for the real user, checked by using it on a phone, not by reading the code.
- Tests cover the parts that would hurt if they broke. The "when to call" card and the corrected-age math always have their own tests.
- **Looked at, not only tested.** The visual gate's review sheet from the PR's CI run (artifact `review-sheet`: every main screen at 390 px, light) has been opened and every red outline is fixed or explained in the PR, and the gate's pictures at 360, 390 and 430 px, light and dark, show no surprise. The sheet is attached to the PR, with screenshots of any screen the change touches (walkthrough chapter 38).
- **iPhone too.** The WebKit runs (iPhone 13 and iPhone SE) in the demo job are green, as well as the Chromium ones.
- **Accessible.** axe passes on every screen, light and dark, contrast included, and a manual VoiceOver and TalkBack pass is done (both, noted in the PR). Target: WCAG 2.2 AA, as in CLAUDE.md.
- Works on iPhone Safari and Android Chrome, older phones included.
- **The right build.** The version shown on About matches the commit the build was made from.
- **Preview before promote.** A demo build goes to the preview folder first, passes the gate there (the CI job "Visual gate on the preview build" is green on that commit: the same screens and approved pictures, on the build served from `/tummy-time-app/preview/`), and only then is the same commit published as the live demo (docs/runbook.md, section 26a).
- **Matches the design picks.** Screens follow the saved design studio picks (`docs/design/studio-picks.json`). A change that departs from them says so in the PR, with the reason.
- **Approved pictures change only on purpose.** The visual gate's approved pictures (`apps/web/e2e-demo/visual-baselines/`) are only replaced in a design-change PR that Devin approves, with all of them made again by CI in one run. GitHub enforces this, and the gate as a required check, only with the repository settings in docs/runbook.md, section 26a, "Repository settings for the visual gate".
- Uses only made-up sample data.
- Stores no field that isn't in the data map.
- PR says what changed and why. Credit for any library, asset or source is in the PR and README.
- No AI filler: no placeholder text, unused code, generic comments or unasked features.
- Client has seen it at a demo and accepted it.

## Every lesson
- Follows the lesson template and the content style guide.
- Reading level 6th to 8th grade.
- Video captioned, with a transcript.
- Clinician sign-off recorded with a name and date.

## Every drop or release
- Someone new can run it from the README alone.
- Decision log and open questions are updated.
- Consent and survey screens stay switched off until the IRB approves.

## Every document for the client or Dr. Gupta
- Bottom line first.
- Unconfirmed facts are marked unconfirmed.
- Sources named; no copied source text.
- Footer: "Selection and arrangement by Devin Ferrell, produced with AI assistance."

Selection and arrangement by Devin Ferrell, produced with AI assistance. © 2026 Devin Ferrell.

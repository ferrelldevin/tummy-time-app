# 0021: Visual review with Argos, with CI choosing who reviews

Status: Accepted (Devin chose Argos on Dec 15). Uploads stay off until Argos is connected.

## Context
- CI already takes a screenshot of every screen, day and night, at three phone sizes (`demo-e2e`), but nothing compared them with the last approved look. A person had to page through the artifact.
- Devin wants the fewest actions on his side without lowering quality: machine-checkable things must never reach him; only taste calls should, in one batch, and every change must still be reviewed by someone other than its builder.
- A hand-built review board (a claude.ai page) was tried first. Devin asked for a proven, existing tool instead of one built from scratch.

## Decision
- **Argos** (argos-ci.com, free Hobby plan) compares each upload with the approved baseline and asks for approve or reject only on what changed. It is wired the way Argos's Playwright quickstart describes: the `@argos-ci/playwright` reporter, `argosScreenshot` (which waits for fonts and images and hides the caret before each picture), and its text-rendering launch flags. One build holds the Pixel 5 screen tour (`screens/`) and each scene photo and icon (`assets/`).
- **CI picks the review lane** from the files a change touches (`scripts/review-lane-rules.mjs`): functional, visual, taste or devin. The lane goes in the job summary and a `review-lane` commit status. Edits to the checks themselves are the `devin` lane, and `.github/CODEOWNERS` makes Devin's review required for them once code-owner review is on for `main`. Every push to `main` uploads, so Argos always has a baseline.
- **Token only in GitHub secrets.** The project token is the repository secret `ARGOS_TOKEN`, added by Devin; it is never in a file or a chat. GitHub does not give secrets to pull requests from forks.
- **Budget.** Only the Pixel 5 size uploads; functional changes and drafts upload nothing and send a skipped build so the check passes.
- **Off without the secret.** Nothing goes to Argos until `ARGOS_TOKEN` exists.
- Full rules and the review phases: `docs/visual-review.md`.

## Options not taken
- **Chromatic.** Free with unlimited reviewers, but Chrome only and built around Storybook, which this repo does not use. Best if other people ever need to review.
- **Percy.** Similar free tier, no advantage here.
- **Lost Pixel.** Approving changes needs its paid platform.
- **Ziflow, Filestage, Frame.io.** Creative proofing tools with no GitHub link and small free tiers; fine later for proofing with the client, not for build review.
- **Keep the hand-built board.** Every feature (baselines, diffs, history, phone review, checks on pull requests) would have to be built and kept up by us.
- **A 1440 px desktop size as well.** The app is for phones first; it would double the screenshots per upload against the monthly limit. Reopen if desktop use matters.

## Consequences
- `@argos-ci/playwright` (MIT) is a web dev dependency and `@argos-ci/cli` (MIT, for `argos skip`) a root one. The CLI brings sharp's libvips (LGPL-3.0), allowed for CI tools only in `scripts/license-rules.mjs`.
- When the monthly limit is reached, uploads pause and the required Argos checks cannot pass until the month resets or the plan changes.
- On the free plan, Argos media are kept 30 days; the record of who approved what stays in Argos and the job summaries.
- `pull_request` runs now also trigger on `ready_for_review`.

## Reopen if
- Other people need to approve (Chromatic's free seats), or the limit is reached most months.
- Argos's free plan stops allowing reviews through its CLI or API, which the reviewer agent needs in phase 2.

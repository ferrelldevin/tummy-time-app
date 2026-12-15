# Visual review with Argos

Who looks at what before a change that alters a screen is merged. The rule: **checks a machine can decide never reach Devin; only taste calls do, in one batch.** Decision record: `docs/adr/0021-visual-review-with-argos.md`. Student chapter: `docs/walkthrough/33-visual-review.md`.

## The pieces

| Piece | What it does | Where |
|---|---|---|
| Screen tour | Every screen, day and night, at three phone sizes, with axe, a sideways-scroll check and a 44 px tap-target check on each | `apps/web/e2e-demo/tour.spec.ts` (CI job `demo-e2e`) |
| Asset pictures | One picture of each scene photo and app icon | `apps/web/e2e-demo/assets.spec.ts` |
| Review lane | Reads the files a change touches and picks its lane | `scripts/review-lane-rules.mjs`, run in CI job `demo-e2e` |
| Argos | Compares each screenshot with the approved one and shows only what changed, with approve or reject per change | argos-ci.com, sent by the Argos Playwright reporter (`apps/web/playwright.demo.config.ts`); screens under `screens/`, photos and icons under `assets/` |

## Lanes

A change takes the highest lane of any file it touches. CI picks the lane from the files. Edits to the lane rules and the other checks are the devin lane, and `.github/CODEOWNERS` makes Devin's review required for them once "Require review from Code Owners" is on for `main`.

| Lane | What it covers | Who decides | Reaches Devin? |
|---|---|---|---|
| functional | Server, database, infra, docs, changed tests. No screen can look different. | CI checks pass or fail. Argos gets a "skipped" build. | Never |
| visual | Screen code that is not taste: layout code, components, shared logic. | Argos shows the change. Phase 1: Devin. Phase 2: the reviewer agent (below). | Phase 1 only, in the same batch |
| taste | Words caregivers read (`content/`, strings), photos, icons, the logo, colors and type (`styles.css`, `design/`), a new screen | Devin, in Argos | Yes, batched |
| devin | Edits to the checks themselves (CI, these rules, the screen tour, license rules) or a deleted test | Devin merges the pull request himself (the `review-lane` status stays pending) | Yes |

Argos itself clears two more cases with no one looking: a screenshot identical to the approved one, and a change already approved earlier in the same pull request.

## What counts as taste (written guideline)

- Any word a caregiver reads, any picture, the logo or icons, any color, font or spacing token, and any new screen.
- Everything else that can move pixels is "visual": a layout fix, a component refactor, a dependency update (`pnpm-lock.yaml`).
- A functional fault is never a taste call. A broken switch, text running off the screen, a contrast failure or a missing picture fails a CI check and the builder fixes the cause. Devin never has to catch one.
- When unsure, the lane rules choose the higher lane.

## Checks and balances

- **The builder never reviews its own work.** Reviews come from Devin or a separate reviewer agent that sees only the evidence (the diff, the Argos build, the CI results), never the builder's reasoning.
- **CI picks the lane** from the files changed, and the rules are tested (`apps/web/tooling/review-lane-rules.test.ts`). Editing the rules is itself a `devin` change.
- **Reviewer agent, in two phases.** Phase 1 (first two weeks of real builds): it may reject anything and may only recommend approval; Devin's calls are compared with its recommendations. Phase 2, only once they agree: it may approve `visual` changes, never `taste` or `devin`. Its verdicts carry an Argos comment that starts "Agent review:" with the lane, the reason and links to the passing checks. On the free plan it acts under Devin's account, so that prefix is how to tell them apart. Its token is never stored in CI or in a file.
- **Weekly sample.** A second agent re-checks some phase 2 approvals. A disagreement goes to Devin and tightens a rule.
- **Required checks.** Once Argos is on, the Argos check is required to merge, so a taste change waits for Devin and everything else flows.
- **Record.** Every run's job summary says the lane and why; the `review-lane` status is on every commit; Argos keeps each approval and comment (30 days of images on the free plan; the `screen-tour` CI artifact keeps them 14 days).
- **The bar goes up.** Every bug that gets past review becomes a new automatic check, fixed at its cause.

## What Devin sees

- One message in Claude Duet when taste picks are waiting: how many, and the link to each Argos build. Nothing when there are none.
- In Argos, on a phone: each changed screen with the old one beside it, approve or reject.

## Screenshot budget

The free plan allows 5,000 screenshots a month and pauses uploads at the limit (no charge). One upload is about 66 screens (33 screens, day and night, Pixel 5 size) plus about 13 asset pictures. To stay inside it:

- Only the Pixel 5 size goes to Argos. The 320 px and 430 px sizes keep every automatic check in `demo-e2e`.
- Nothing uploads for a `functional` change or a draft pull request. A draft uploads when it is marked ready.
- Main uploads only when the merged change can alter a screen.

If uploads ever pause at the limit, the required Argos checks cannot pass. Then either take the checks off "required" until the month resets, or move to the paid plan; both are Devin's call.

## Turning it on (once)

Devin's steps (his account):
1. Sign in at argos-ci.com with GitHub.
2. Install the Argos GitHub app on `ferrelldevin/tummy-time-app` only, and create the Argos project from that repository.
3. Save the project's Argos token as a GitHub Actions repository secret named `ARGOS_TOKEN` (GitHub: Settings → Secrets and variables → Actions → New repository secret). Never in a file or a chat.
4. Save the same token as a Dependabot secret named `ARGOS_TOKEN` (GitHub: Settings → Secrets and variables → Dependabot), because Dependabot's pull requests can't read Actions secrets. Without it they wait on Argos forever once its check is required.
5. Turn on "Require review from Code Owners" for `main`, so edits to the checks need his review.

Then ours:
6. Push once and confirm the first Argos build in the Actions log. Every push to `main` uploads, and that build is the baseline pull requests are compared with; until one runs, pull request builds have nothing to compare with.
7. Mark the Argos check as required on `main`, after its first run.
8. Check on day one that the free plan accepts reviews through the Argos CLI and API (its pricing lists team reviews under the paid plan).

## How to run it yourself

- Lane for a list of files: `node scripts/review-lane.mjs files.tsv` (one `status<TAB>path` line per file).
- Screen tour and asset pictures: `pnpm test:e2e:demo`; the pictures land in `apps/web/tour-shots/`.
- If the tour fails partway, Argos gets a partial build where the missing screens show as removed. The job is red then, so fix the tour first.
- Screens go to Argos only from CI. Locally `ARGOS_UPLOAD` is unset, so nothing uploads; the pictures land in `apps/web/test-results/`.

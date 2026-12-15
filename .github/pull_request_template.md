## What changed

## Why

## Block and card
Block number, and the step numbers from docs/build-plan.md this PR covers.

## How it was checked
- [ ] CI is green, with no test skipped or weakened
- [ ] Used on a real phone (if it touches a screen)
- [ ] Screen reader pass done (if it touches a screen); notes below
- [ ] No new stored field, or docs/data-map.md updated first
- [ ] No medical wording added without the placeholder label
- [ ] Walkthrough chapter added or updated in docs/walkthrough/

## Looked at like a user (if it touches a screen)
See docs/knowledge/definition-of-done.md, "Every feature", and walkthrough chapter 38.
- [ ] Review sheet opened (CI artifact `review-sheet`); every red outline fixed or explained below
- [ ] Gate pictures at 360, 390 and 430 px, light and dark, show no surprise
- [ ] iPhone 13 and iPhone SE (WebKit) runs are green
- [ ] axe passes on every screen, light and dark (WCAG 2.2 AA)
- [ ] Version on About matches the build's commit
- [ ] Matches the design studio picks (docs/design/studio-picks.json), or the difference is explained
- [ ] Approved pictures (apps/web/e2e-demo/visual-baselines/) unchanged, or this is a design-change PR and all of them were made again by CI in one run
- [ ] For a demo publish: "Visual gate on the preview build" green on the commit, preview checked at /preview/, then the same commit promoted (docs/runbook.md, section 26a)

Review sheet: (link to the CI run's `review-sheet` artifact)

Screenshots of the screens this changes:

## Credit
Libraries, assets or sources added. Which parts were AI-drafted, and who reviewed them.

# Lighthouse budgets for speed and accessibility

Until now, speed was measured by hand once. A change could make the demo slower, heavier or less accessible and every check would still pass. This chapter adds Lighthouse to CI with fixed budgets, on a phone and at desktop width, so a pull request that breaks a budget fails.

**Where this stands.** CI only. The app, its builds and the public demo link are unchanged.

## 1. What was built

| Change | Where |
|---|---|
| A workflow that builds the demo and runs Lighthouse on it twice: phone settings, then desktop width | `.github/workflows/lighthouse.yml` |
| The phone budgets | `.github/lighthouse/phone.json` |
| The desktop budgets (same, with a tighter largest-paint limit) | `.github/lighthouse/desktop.json` |
| Results kept out of git | `.gitignore` |
| Credit | `CREDITS.md` |

## 2. The budgets

| Measure | Budget | Demo today (phone) |
|---|---|---|
| Performance score | 90 or more | 100 |
| Accessibility score | 100 | 100 |
| Best practices score | 100 | 100 |
| SEO score | 90 or more | 100 |
| Largest picture or text block painted | 2.5 s phone, 1.5 s desktop | 1.9 s, 0.5 s |
| Layout shift while loading | 0.1 or less | 0.01 |
| Time the page is blocked by scripts | 200 ms or less | 0 ms |
| Total download | 400 KiB or less | 256 KiB |
| Errors in the browser console | none | none |

## 3. Why this way

**Budgets, not just a score.** A score can stay at 90 while the page doubles in size. The byte, paint and layout-shift limits catch that directly.

**Accessibility and best practices must be perfect.** The demo already scores 100 on both, and the app's rule is WCAG 2.2 AA on every screen. Anything less is a regression worth looking at.

**Five loads, each speed measure's median judged.** Speed varies between runs on a shared CI machine, so Lighthouse CI loads the page five times. Each speed limit (blocking time, largest paint, layout shift) is judged on that measure's own median across the five. The scores and the size limit pass when any one run passes, so one slow load does not fail a PR. The console check is the opposite: an error in any run fails it, because an error that shows up only sometimes is still a bug. It started with three loads judged on Lighthouse CI's "median run", which picks one whole run (the one nearest the median paint and interactive times) and judges its blocking time. On the first night that picked run measured 286 ms against the 200 ms limit with no app change, while the runs before and after passed. So the fix was a true median over more loads, not a looser limit.

**The demo build, served as plain files.** It is what the client opens. `staticDistDir` makes Lighthouse CI serve `apps/web/dist-demo/` itself, so no server or database is needed.

**Only Home is measured.** The demo keeps its screens in memory, so Home is its one address. The demo browser tests in `ci.yml` already open every other screen and run axe on each.

**The action is pinned by commit**, like every other action in this repo, and results are uploaded as workflow artifacts, never to a public report host.

**Proved to fail.** A copy of the demo with an image missing its alt text and a script that logs an error failed three budgets (accessibility, best practices, console errors) and exited with an error.

## 4. How to build it yourself

1. Build the demo, then run Lighthouse CI once against the folder to see today's numbers.
2. Set each budget a little past today's number, so it passes now and fails on a real regression.
3. Break a copy on purpose and check the gate fails. A gate that never fails proves nothing.
4. Add the workflow and pin the action to a commit.

## 5. How to run it

In CI it runs on every pull request and every push to `main`. The reports are in the run's artifacts (`lighthouse-phone`, `lighthouse-desktop`), each one a copy of the `.lighthouseci` folder for that run.

On your own computer:

Runs in: Git Bash, from the repo root (Google Chrome installed)
```bash
pnpm build:demo
npx @lhci/cli@0.17.0 autorun --config=.github/lighthouse/phone.json
npx @lhci/cli@0.17.0 autorun --config=.github/lighthouse/desktop.json
```

The reports land in `.lighthouseci/report-phone/` and `.lighthouseci/report-desktop/` (the folder is ignored by git).

Written with AI assistance and reviewed by Devin Ferrell.

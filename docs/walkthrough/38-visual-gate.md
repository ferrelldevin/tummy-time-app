# The visual gate: looking at every screen like a user

Until now, "done" meant the tests were green and someone had read the code. Tests read the page's structure (is there a button called "Next"?), not how it looks. So a bottom bar whose "When to call" label broke onto two lines at phone size passed every check. This chapter adds a gate that looks at the screens: it measures each one in a real browser at real phone sizes, compares it with an approved picture, and makes one page a person can look through in a minute.

**Where this stands.** Tests, CI and docs, plus one app change that only the preview build sees: it stores under its own names in the browser (section 6). No screen, route, stored field or string changed. See ADR 0021.

## 1. What was built

| Change | Where |
|---|---|
| A walk through every main screen and state, by tapping, with checks and a picture on each | `apps/web/e2e-demo/visual.spec.ts` |
| The list of every screen the walks picture, and every project they run on; the walks and the baselines workflow both check against it | `apps/web/e2e-demo/visual-screens.json`, `visual-screens.ts` |
| The checks: sideways scroll, clipped text, overlapping or covered text and controls, the tab bar, tap targets, axe, and the review flags | `apps/web/e2e-demo/visual-checks.ts` |
| The review sheet: one HTML page with every screen at 390 px, flagged screens outlined in red with a reason | `apps/web/e2e-demo/visual-sheet.ts`, `visual-teardown.ts` |
| Eight new test projects: 360, 390 and 430 px wide in Chromium, light and dark; iPhone 13 and iPhone SE in WebKit | `apps/web/playwright.demo.config.ts` |
| The approved pictures, one folder per project | `apps/web/e2e-demo/visual-baselines/` |
| CI installs WebKit too, keeps the `review-sheet` and `visual-diffs` artifacts, and has 40 minutes | `.github/workflows/ci.yml` (job name unchanged) |
| A second CI job, "Visual gate on the preview build": the same walks and pictures against the preview build, served from `/tummy-time-app/preview/` | `.github/workflows/ci.yml`, `apps/web/playwright.demo.config.ts` (`DEMO_PREVIEW=1`) |
| A workflow that makes every approved picture again on CI and commits them to the PR; a second one takes its label off a fork's PR | `.github/workflows/visual-baselines.yml`, `visual-baselines-unlabel.yml` |
| `pnpm build:demo:preview`, the demo built for `/tummy-time-app/preview/`; both demo builds stop if a service worker file appears or a script reaches `navigator.serviceWorker` | `package.json`, `scripts/build-demo.mjs`, `apps/web/tooling/demo-build.mjs`, `apps/web/vite.config.ts` |
| The preview stores under its own names in the browser, so it never shares or resets the live demo's data | `apps/web/src/storage-names.ts` and the four stores that use it |
| Unit tests for the sheet page, the screen list, the build checks and the storage names | `apps/web/tooling/visual-sheet.test.ts`, `tooling/visual-screens.test.ts`, `tooling/demo-preview.test.ts`, `src/storage-names.test.ts` |
| Changes to the approved pictures, the screen list, the gate's test, its checks and settings, and the workflows need Devin's review | `.github/CODEOWNERS` |
| The definition of done, the PR template, the runbook's "Preview before promote" and the repository settings that make the gate binding | `docs/knowledge/definition-of-done.md`, `.github/pull_request_template.md`, `docs/runbook.md` 26a |

## 2. Why this way

**Established tools, nothing homemade.** Playwright already drives the demo tests. Its `toHaveScreenshot` compares pictures, and `@axe-core/playwright` is already how we run axe. The gate adds checks and a walk, not a framework.

**Measure what a person sees.** Every check reads real boxes from the browser (`getBoundingClientRect`, `scrollWidth`). "Too much text" is judged the same way: a run of paragraphs taller than half the screen gets flagged, whatever the word count, because a short sentence in a narrow card can fill a phone too.

**The whole screen, not just the top.** The app scrolls inside one box, `.app-scroll`, not the page. Playwright's "full page" picture only sees the first screen of it. The gate makes the window as tall as the screen's content, so the box shows everything, takes the picture, and puts the window back. The app's own layout is untouched.

**Pictures that do not wobble.** A picture compare fails on any change, so everything that moves by itself is pinned: animations and the text cursor are frozen by Playwright; the page's clock is Playwright's fake clock, starting at the same morning on every run; the clock is stopped for the running timer (it reads 1:05), the breathing circle and the "Lesson done" bar; a new family's random code and the build's version line are masked.

**Approved pictures come from CI.** Fonts and anti-aliasing differ between a laptop and GitHub's Linux runner, so a picture made on a laptop would fail on CI forever. A workflow makes all of them on CI and commits them.

**Hard checks fail; flags ask for a look.** Things that are simply wrong (cut-off text, overlapping buttons, a broken tab bar, a small target, axe) fail the gate. Things that need judgment (the main button below the fold, a wall of text, a button label on two lines) go on the review sheet with a red outline for a person to decide.

**Covered things count as overlap.** Two boxes can be apart and still have one painted over the other: a circle that grows, a picture, a soft halo. The gate asks the browser what is on top (`document.elementFromPoint`) at points across every line of text and inside every control. A halo drawn with `box-shadow` spread is invisible to that test, so the gate also measures how far each ring reaches and looks for words or controls under it. Words a screen reader hears but nobody sees (`.visually-hidden`, a 1 px box) are left out of every text check.

**Known problems stay visible.** The gate found two problems on `main` that other branches are fixing: "When to call" wraps in the tab bar at every width, and on Baby crying the breathing circle's outer halo is painted over the words above it and the button below. Each is listed in `KNOWN_ISSUES` (the halo one pinned to the breathing circle, so a halo from anything else still fails), still shows on the sheet, and the gate fails once it stops happening until the line is deleted, so the list cannot rot.

## 3. Old -> new

`apps/web/playwright.demo.config.ts`, the projects:

```
android, small-phone, large-phone          ->  the same three (they skip visual.spec.ts)
(Chromium only)                                + v360-light, v360-dark, v390-light, v390-dark,
                                                 v430-light, v430-dark (visual.spec.ts only)
                                               + iphone-13, iphone-se (WebKit, every demo test)
```

`apps/web/playwright.demo.config.ts`, new settings:

```
(none)                                     ->  snapshotPathTemplate: e2e-demo/visual-baselines/{project}/{name}.png
                                               toHaveScreenshot: threshold 0.1, maxDiffPixels 10,
                                                 animations "disabled", caret "hide", scale "css"
                                               globalTeardown: writes the review sheet
                                               workers: 4 on CI
```

`.github/workflows/ci.yml`, the demo job:

```
timeout-minutes: 20                        ->  timeout-minutes: 40
playwright install --with-deps chromium    ->  playwright install --with-deps chromium webkit
artifacts: screen-tour                     ->  screen-tour, review-sheet (always), visual-diffs (on failure)
```

`apps/web/e2e-demo/tour.spec.ts`, the tap-target check:

```
function smallTargets(...) { ... }  (local)  ->  import { smallTargets } from "./visual-checks"
                                                 (same rule, now shared with the gate)
```

`apps/web/vite.config.ts`, the demo's folder:

```
base: demo ? "./" : "/"                    ->  base: demo ? demoOptions.base : "/"
outDir: "dist-demo"                            outDir: demoOptions.outDir ("dist-demo-preview" for a preview)
(no storage prefix)                            __STORAGE_PREFIX__: demoOptions.storagePrefix ("preview-")
                                               (demoBuild(DEMO_BASE) in tooling/demo-build.mjs; DEMO_BASE
                                               must be "./" or a folder like /a-b/c/)
```

`scripts/build-demo.mjs`, the end:

```
(nothing)                                  ->  stop the build if dist-demo or dist-demo-preview
                                               holds sw.js, registerSW.js or workbox-*.js, if any
                                               built script reaches navigator.serviceWorker, or if
                                               the preview uses a live demo storage name (or the
                                               live demo a preview one)
```

`docs/knowledge/definition-of-done.md`, "Every feature": new required lines (review sheet looked at and attached, iPhone runs green, axe plus the manual VoiceOver and TalkBack pass, both still required, with the target raised to WCAG 2.2 AA, version matches the commit, preview before promote, design picks, approved pictures only in an approved design PR).

## 4. Build it yourself

1. Write one test that walks screens by tapping, the way a person does. After each screen appears (wait for its heading), call a `shoot(name)` helper.
2. In `shoot`, first take the picture. Make the window taller by `scrollHeight - clientHeight` of the scrolling box (repeat until nothing is hidden), call `expect.soft(page).toHaveScreenshot(name)`, then put the window back. `expect.soft` lets the walk go on after a difference.
3. Then check the screen. In one `page.evaluate`, measure: elements with their own text whose `scrollWidth` is larger than `clientWidth` (cut off); pairs of controls whose boxes overlap and that do not contain each other; text or controls with something else on top (`elementFromPoint`); rings drawn by `box-shadow` spread that reach over text; the tab bar's items (same top, same padding and border, the leftover room shared out evenly, even gaps, inside the bar and the window). Collect problems in a list and fail once at the end of the walk.
4. Add flags for the sheet: the first `.btn--primary` below the bottom of the scroll box; runs of side-by-side paragraphs and lists taller than half the box; buttons whose text has more than one line top (`Range.getClientRects()` on the text).
5. Tag each element a finding is about with a `data-vg` attribute, read the tagged boxes with the window tall, and write the picture and findings to a folder. In `globalTeardown`, put them into one HTML page with the pictures inlined as base64 and a red box per finding, placed in percent of the picture.
6. Use `page.clock.install({ time })` before the first page load. To freeze a moving screen, `pauseAt` a moment just ahead, tap, `runFor` a set time, take the picture, then `resume()`. Never run axe while the clock is stopped: axe waits on timers.
7. Add a project per size and theme, and set `snapshotPathTemplate` so the approved pictures sit in one committed folder.

## 5. Run it

On your computer (pictures will not match CI's, so expect picture differences; the checks and the sheet still work):

Runs in: Git Bash, from the repo root
```bash
pnpm install --frozen-lockfile
pnpm --filter @tummy/web exec playwright install chromium webkit   # once
pnpm test:e2e:demo                                                 # everything
pnpm --filter @tummy/web exec playwright test -c playwright.demo.config.ts visual.spec.ts --project v390-light
DEMO_PREVIEW=1 pnpm test:e2e:demo                                  # the same, on the preview build
```

The sheet is written to `apps/web/review-sheet/review-sheet.html`. Open it in a browser.

On CI: every pull request runs it in the job "Demo build on three phone sizes, with a screenshot of every screen", and the visual walks again on the preview build in "Visual gate on the preview build". On the run's page, under Artifacts, download `review-sheet` (or `review-sheet-preview`); if a picture differed, `visual-diffs` (or `visual-diffs-preview`) has the expected, actual and difference images.

### Make new approved pictures (after a screen changes on purpose)

1. Push the change to its pull request, and wait until you will push nothing more before the pictures.
2. Add the label `update-visual-baselines` to the pull request. Adding it is the only thing that starts the "Visual baselines" workflow; a push while it is on does nothing. The workflow makes every picture again from the pull request's head commit, checks the set is exactly the screen list (`visual-screens.json`: every screen on every project), and commits them to the branch as one commit, "Visual baselines: every picture made again by CI run ...". If the branch moved meanwhile, the push is refused and nothing is committed. Then it takes the label off by itself, whatever happened (on a fork's pull request, `visual-baselines-unlabel.yml` does it, once that file is on `main`).
3. Pull the bot's commit and push your next commit, so CI checks the new pictures. GitHub does not start CI for a commit its own token made. An empty commit is fine:

   Runs in: Git Bash, in your branch's folder
   ```bash
   git pull --ff-only
   git commit --allow-empty -m "Check the new visual baselines"
   git push
   ```
   Closing and reopening the pull request also starts CI, but it also takes the PR's demo preview down and puts it up again (chapter 42).
4. Look at the changed pictures in the PR's "Files changed" (GitHub shows old and new side by side). Only a design-change PR Devin approves may change them; `.github/CODEOWNERS` asks for his review on any change to them.

To try again (a run failed, or the branch moved), add the label again: it is already off.

When several branches have changed screens, merge them first, then do this once on one PR: one CI run, one commit, every picture.

### Read the review sheet

- The title says how many screens there are and how many are flagged. "Only flagged" hides the rest; "Dark page" switches the sheet itself (not the screens) to dark.
- A red outline means "look at this screen". Each red line says why, in plain words, and the red boxes on the picture show where.
- "(known: ...)" marks a problem another branch is fixing.
- A flag is a question, not a verdict: a long lesson screen may be fine. Say why in the PR when you keep one.

## 6. Review round: what changed and why

An independent review found six problems. Each fix, old -> new.

**The label could approve a later push.** The workflow ran on every push while the label was on, so a regression pushed in that window was pictured and committed as approved.

```
on: pull_request types [labeled, synchronize,    ->  on: pull_request types [labeled]
    reopened]                                        if: github.event.label.name == 'update-visual-baselines'
if: contains(labels, 'update-visual-baselines')      new job "unlabel": takes the label off, always
```

**Pictures were made from one commit and committed onto another.** A `pull_request` run checks out the merge with `main` by default, but the pictures were committed onto the branch's head.

```
actions/checkout (default: the merge commit)     ->  actions/checkout with ref: head.sha
```

**A partial set could replace a whole one.** `|| echo` let a walk that stopped part way through go on, and "more than 0 pictures" passed it. The list of screens now lives in one file, and both jobs check the pictures against it exactly.

```
test "$count" -gt 0                              ->  the file list must equal every screen in
                                                     visual-screens.json on every project in it
                                                     (272 today), no links, each one a PNG
```

**The compare was too loose.** 0.2% of a tall screen is 1,000 to 2,000 pixels, on top of a 0.2 color tolerance, so a changed word could pass. A new test, "one changed word fails the picture compare", changes one word on Home (same length, so nothing moves) and checks the compare now fails; the run's report notes how many pixels differed.

```
maxDiffPixelRatio: 0.002                         ->  threshold: 0.1, maxDiffPixels: 10
```

**The screen reader check was weakened.** It is required again, both readers.

```
"a manual VoiceOver or TalkBack pass is done     ->  "and a manual VoiceOver and TalkBack pass
 whenever a phone is at hand"                         (both, every feature, noted in the PR)"
```

**The preview claims were not real.** The gate only ever walked the live build, and the preview and the live demo share one origin (`ferrelldevin.github.io`), so they shared localStorage and IndexedDB: "Reset the demo" on one reset both.

```
(gate runs on dist-demo only)                    ->  DEMO_PREVIEW=1: build the preview, serve it at
                                                     /tummy-time-app/preview/, run every demo test
                                                     there; CI job "Visual gate on the preview build"
"tummy-plan", "tummy-demo-server",               ->  STORAGE.plan, ... from src/storage-names.ts:
"tummy-time", "tummy-study" (in each store)          the same names in every build, "preview-..."
                                                     in the preview; the walks check the browser holds
                                                     only this build's names
```

Smaller fixes: the long demo click path gets 180 s instead of 90 s on WebKit iPhones only, where it runs two to three times slower than in Chromium and once ran out of time on iPhone 13; after signing in, the demo tests wait for the app to open the Log by itself instead of tapping the Log tab (a tap while the sign-in is still finishing is an open app problem, `docs/testing/open-issues.md`; waiting for the Sign in button to go did not help, because it only renames itself "Signing in..."); the Baby crying known issue matches only a halo drawn by `.breathe__circle`; the tests open `./` instead of `/`, so they work under the preview's folder; `.github/CODEOWNERS` names Devin for the approved pictures and the workflows.

## 7. Second review round: what changed and why

A second independent review found the gate safe, with two things to fix and four small ones. Each fix, old -> new, then what changed when `main` moved.

**The sign-in race had no issue.** It was only written up in `docs/testing/open-issues.md`, where nobody is assigned to it. It is now issue #110, and the entry links it.

```
(write-up only)                                  ->  issue #110; open-issues.md: "Issue: #110. Close
                                                     it, and delete this entry, when the fix merges."
```

**The gate was not binding.** Nothing made "Visual gate on the preview build" a required check, and `.github/CODEOWNERS` only asks for a review if "Require review from Code Owners" is on. Those are repository settings our tools cannot read or change (GitHub answers 403), so the runbook now has the exact steps for Devin, with a check that they worked, and the definition of done points to them. It also says why the code-owner review cannot be given on PRs opened under Devin's own account (GitHub never lets an author approve their own PR), and what would fix that.

```
(nothing)                                        ->  docs/runbook.md 26a, "Repository settings for the
                                                     visual gate": five steps at Settings > Branches
```

**The bot's push could follow a branch moved back.** The commit job already pushed plainly (never forced), which Git refuses when the branch moved forward. But if someone moved the branch back to an older commit, a plain push of our new commit would still be a fast-forward from there and go through. Now the job first checks the branch is still exactly the commit it pictured. A `--force-with-lease` push would check the same thing, but it is a forced push and would allow a rewrite if the step ever changed; we never rewrite history, so the check stays apart from a plain push.

```
git push origin "HEAD:refs/heads/$HEAD_REF"      ->  now="$(git ls-remote origin refs/heads/$HEAD_REF | cut -f1)"
                                                     [ "$now" = "$HEAD_SHA" ] || stop, push nothing
                                                     git push origin "HEAD:refs/heads/$HEAD_REF"
```

**The gate's own settings had no owner.** Loosening the compare (`playwright.demo.config.ts`), dropping a screen from `visual-screens.json`, or skipping a walk in `visual.spec.ts` could let a changed screen through without a new picture. They, and `visual-checks.ts` (the layout findings), now need Devin's review too.

```
/apps/web/e2e-demo/visual-baselines/             ->  + /apps/web/e2e-demo/visual-screens.json
/.github/workflows/                                  + /apps/web/e2e-demo/visual.spec.ts
/.github/CODEOWNERS                                  + /apps/web/e2e-demo/visual-checks.ts
                                                     + /apps/web/playwright.demo.config.ts
```

**A fork's label stayed on.** On a pull request from a fork, GitHub gives the workflow a read-only token, so its "Take the label off" job could not run there. A second, small workflow now runs from `main` after each Visual baselines run, with this repository's token. It checks nothing out and runs nothing from the fork: it confirms the run really made pictures (another label also starts the workflow, with its jobs skipped), finds the fork's open pull request by its owner and branch, and removes that one label.

```
unlabel job: only for branches in this repo     ->  the same, plus visual-baselines-unlabel.yml:
(fork: label stays on)                               on workflow_run "Visual baselines" completed,
                                                     fork PRs only, removes "update-visual-baselines"
```

GitHub only starts a `workflow_run` workflow from the copy on the default branch, so this one works from the moment it is merged; it cannot run on this PR.

**The service worker scan missed other spellings.** It looked for `serviceWorker.register(` only, so `serviceWorker["register"](...)` passed, and so did the way the real app does it (`apps/web/src/update/updater.ts` keeps `navigator.serviceWorker` as `container` and calls `container.register(...)`). A demo build must have no worker, and today neither demo build's scripts contain the word `serviceWorker` at all (checked with grep). So the rule is now: no built script may reach `navigator.serviceWorker` in any spelling; only the feature test `"serviceWorker" in navigator` is allowed, because it reads nothing.

```
registersServiceWorker(files):                   ->  usesServiceWorker(files):
  /serviceWorker\s*\.\s*register\s*\(/              remove every "serviceWorker" in ...,
                                                     then fail on any "serviceWorker" left
```

One test line changed meaning: `const s = navigator.serviceWorker; s.ready` used to pass the check and now fails it, on purpose (that copy is exactly how a worker gets registered without the word "register" next to it). New tests cover brackets, optional chaining, a copy of the container and the allowed feature test.

**Main moved under the gate.** The five-tab bar (PR #93) merged into `main` while this round ran, and the first CI run on the merge failed in two ways that are not about pictures. Both are the gate doing its job, and both are fixed at the rule:

- The known issue "When to call wraps at every width" stopped happening, so the gate failed until its line was deleted, as designed. It is deleted.
- The tab bar check asked for five tabs of the same width. That was the old bar. The new bar is designed so each tab starts at its word's width and the room left over is shared out evenly (chapter 36), so "When to call" is rightly wider. The check now asks for that: every tab has the same padding and border, and each is wider than its own width by the same amount (within 1.5 px), read the way the bar's own check reads it. A tab given extra padding, or a bar that squeezes one tab, still fails. The same design lets "When to call" alone take two lines under 360 px wide (the 320 px iPhone SE); the gate now flags that for a person instead of failing, the same rule as `e2e-demo/nav.spec.ts`. Anywhere else a wrapped tab label still fails.

```
tabs not the same width (> 1.5 px)               ->  tabs not the same padding and border, or the
                                                     room left not shared out evenly (> 1.5 px)
KNOWN_ISSUES: "When to call" wraps (all sizes)   ->  (deleted) wrap on "When to call" under 360 px:
                                                     a flag; anywhere else: fails
```

Not done this round, on purpose: the approved pictures are not made again. That happens once, after the other design PRs merge, so there is one picture commit for all of them.

## Credits

Playwright (Apache 2.0) and axe-core with @axe-core/playwright (MPL 2.0) were already in the project and are listed in `CREDITS.md`. Playwright's WebKit build is downloaded by CI to run the tests and is not shipped in the app. No new library or asset.

Written with AI assistance and reviewed by Devin Ferrell.

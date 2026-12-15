# 0021: A visual gate: screens checked and compared as pictures before work is done

Status: Proposed

## Context
- "Done" meant green tests and a code review. Tests read the page's structure, not how it looks, so a bottom bar that looked broken at phone size passed every check. Nobody had looked at the screens the way a caregiver does.
- The app scrolls inside one inner element (`.app-scroll`). A normal full-page screenshot only gets the first screen of it.
- The demo build (ADR 0010) needs no server, so it can be walked end to end in CI on any browser.
- Pictures made on different machines differ a little (fonts, anti-aliasing), so approved pictures must be made where they are compared.

## Decision
- **One more Playwright spec, in the demo tests.** `apps/web/e2e-demo/visual.spec.ts` walks every main screen and state by tapping: first open and Getting started, Home, Lessons, every step of lesson 1a, every step of Baby crying (breathing included), sign-in and the family code, the log, the timer while it runs, Share with a caregiver, About, When to call. It runs in the existing CI job, so the required check keeps its name.
- **Sizes, themes and engines.** Chromium at 360x780, 390x844 and 430x932, light and dark; WebKit on Playwright's built-in "iPhone 13" and "iPhone SE", light. The iPhones run every demo test, not only the visual ones.
- **Hard checks, on every screen and size:** nothing scrolls or sticks out sideways; no text cut off (`scrollWidth > clientWidth`); no two controls on top of each other; the tab bar in one row, even, inside its pill, the screen and the safe area, with every label on one line; every tap target at least 44 by 44 px; axe with contrast on (WCAG 2.2 AA). A problem fails the test after the whole walk, so one run lists them all.
- **Whole-screen pictures.** For each picture the window is made as tall as the screen's content, so `.app-scroll` shows all of it, then put back. The app is not changed. Animations and the caret are frozen by Playwright; the page's clock is Playwright's fake clock from a fixed start, stopped for the timer and breathing pictures; a new family's code and the build version are masked.
- **Approved pictures.** `toHaveScreenshot` against `apps/web/e2e-demo/visual-baselines/<project>/`, failing when more than 10 pixels differ by more than 0.1 in color, however tall the screen (a test proves one changed word fails). New pictures are only made on GitHub's Linux runner by `.github/workflows/visual-baselines.yml` (adding a PR label, which starts it once and is then taken off, or a manual run), from the PR's head commit, checked to be exactly the screens in `e2e-demo/visual-screens.json` on every project, and committed from its artifact, all at once. Only a design-change PR Devin approves may change them.
- **Review sheet.** Every run writes one self-contained HTML page (`apps/web/review-sheet/review-sheet.html`, CI artifact `review-sheet`) with every screen at 390 px, light. A screen gets a red outline, a red box and a one-line reason when its main button is below the fold, a block of text is taller than about half the screen, a button or tab label wraps, or things are cut off, overlap or fail axe. These flags judge density by how the screen looks, not by counting words, and only the hard checks above fail the gate.
- **Covered counts as overlap.** Besides boxes that overlap, the gate asks the browser what is painted on top at points across each line of text and inside each control, and measures how far `box-shadow` rings reach, since a hit test cannot see them.
- **Known problems are listed, not hidden.** A problem found on `main` that another branch is fixing goes in `KNOWN_ISSUES` with the fix named. It still shows on the sheet. When it stops happening the gate fails until the line is deleted.
- **Preview before promote.** `pnpm build:demo:preview` builds the demo for `/tummy-time-app/preview/`, and CI runs the visual gate on that build served from that folder (`DEMO_PREVIEW=1`, job "Visual gate on the preview build"). The demo has no service worker (ADR 0010), so the live demo cannot serve an old cached copy in place of a preview; the build now stops if either demo build contains a worker file or any of its scripts reaches `navigator.serviceWorker`. The preview and the live demo share one origin, so the preview stores under its own browser storage names (prefix `preview-`, set at build time) and cannot read or reset the live demo's sample data.

## Options not taken
- **A hosted visual-testing service (Percy, Chromatic, Applitools).** Paid plans, an outside account, and screenshots of a health-related app leaving our CI. Playwright already does the compare.
- **Stitching several viewport screenshots into one image.** Needs an image library and gets seams under the sticky parts; a taller window gives the same picture in one shot.
- **Changing the app's CSS for the capture** (turning the inner scroll off). The picture would then not be the layout a phone shows.
- **Counting words or sentences for "too much text".** A short sentence in a narrow card can still fill the screen; measuring the rendered height is what a reader sees.
- **Making approved pictures on a laptop.** Fonts render differently; every CI run would fail.

## Consequences
- The demo job takes longer (WebKit plus about 40 short walks). Its time limit is 40 minutes. The preview gate runs as a second job beside it.
- Any change that alters a screen needs new approved pictures in the same PR, made by CI. That is on purpose: a screen change is seen before it merges.
- The approved pictures add files to the repo (one PNG per screen per project). Regenerating replaces them all.
- When a walked screen's words or buttons change, its steps in `visual.spec.ts` change with it.

## Reopen if
- The repo grows too heavy from pictures (then Git LFS, or fewer projects with pictures).
- WebKit in CI turns out flaky for reasons that are not the app's.

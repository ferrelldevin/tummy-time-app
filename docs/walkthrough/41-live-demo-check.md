# A check of the live demo after every change

The public demo link now changes as work lands, and it is on phones' home screens. This chapter adds a check that opens the live link after every change, the way a person does, and puts the last good version back by itself if anything is wrong.

**Where this stands.** Workflow, browser check and docs only. The app and its builds are unchanged.

## 1. What was built

| Change | Where |
|---|---|
| A workflow that runs after every publish of `gh-pages`, or by hand | `.github/workflows/demo-live-check.yml` |
| The browser check: every screen in the bottom bar, three screens, two themes | `apps/web/e2e-live/live.spec.ts`, `apps/web/playwright.live.config.ts` |
| A wait until the live link shows the version just pushed | `scripts/wait-for-live.sh` |
| How it works and how to run it | `docs/demo.md`, "After every change to the live link" |

## 2. What it checks

Six looks: a phone (390 px wide, Chrome's engine), an iPhone 13 (Safari's engine) and a desktop screen (1280 px), each with the phone or computer set to day and to night. On each look it opens Home, then every link in the bottom bar, and on every screen checks that:

- the screen has its main heading,
- nothing scrolls sideways or sticks out past the edge,
- the page color matches the theme (dark at night, light by day),
- axe finds no accessibility problems,
- no script error or console error was raised, and every file loaded.

A second test checks that the page did not come from a service worker's cache, so a phone with the demo on its home screen gets the newest version on its next open.

A picture of every screen is kept in the run's artifacts for 30 days.

## 3. Why this way

**The live link, not a local build.** The other browser tests check a build on the CI machine. This one checks what people actually open, after GitHub Pages has published it, so a bad publish, a missing file or a cache problem shows up too.

**Wait for the new version first.** GitHub Pages takes a minute or so to publish and can serve an old page for up to ten minutes. The wait script compares the live `index.html` with the one on `gh-pages`, asking with a new query string each time so the cache does not answer, and gives up after 20 minutes. A version that never appears fails the run but puts nothing back, because the check never looked at it.

**Pass moves `demo-verified`; fail puts it back.** On a pass, the commit becomes `demo-verified` (chapter 39). On a fail, the workflow runs the same restore script as "Restore the demo", so the link goes back to the last version that passed. It does not put back when the failed version is already the verified one, because there is nothing better to go to.

**One retry.** The live site is on the open internet. One retry stops a dropped connection from pulling a good demo; a real fault fails both tries.

**Wait for each screen to settle.** A tab can lead on to another screen (Log asks who you are first). The check waits until the heading changes and then holds still for half a second, so it never measures a screen in passing. The first version measured too soon and failed on a good demo; that was the check's fault, not the app's, and it was fixed before this was merged.

**Takes turns with other writers.** The live job joins the `gh-pages-writes` group, the same as "Restore the demo".

**Pull requests test the check.** A pull request that changes the check runs it against a copy of `gh-pages` served at the same `/tummy-time-app/` path on the CI machine. It writes nothing.

**Proved both ways.** On today's demo it passed three runs in a row on the phone and desktop looks. With one stylesheet removed from a copy, it failed: the page scrolled sideways and the missing file was reported (HTTP 404).

## 4. How to build it yourself

1. Write a browser test that takes its address from an environment variable, and uses relative paths (`./`) so it works under a folder like `/tummy-time-app/`.
2. Serve a copy of the published files at the same folder path and run the test against it until it passes reliably.
3. Break the copy on purpose and check that the test fails.
4. Add the workflow: wait for the new version, run the test, then mark it verified or put the last verified version back.

## 5. How to run it

In GitHub: Actions, "Live demo check", "Run workflow". Untick "put the last verified version back" to only check.

On your own computer:

Runs in: Git Bash, from the repo root
```bash
pnpm --filter @tummy/web exec playwright install chromium webkit
LIVE_URL=https://ferrelldevin.github.io/tummy-time-app/ pnpm --filter @tummy/web test:e2e:live
```

Pictures and the report land in `apps/web/live-report/` (open `index.html`).

Written with AI assistance and reviewed by Devin Ferrell.

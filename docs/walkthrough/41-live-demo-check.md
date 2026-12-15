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

Six looks: a phone (390 px wide, Chrome's engine), an iPhone 13 (WebKit, the engine under Safari) and a desktop screen (1280 px), each with the phone or computer set to day and to night. On each look it opens Home, then every link in the bottom bar, and on every screen checks that:

- the screen has its main heading,
- nothing scrolls sideways or sticks out past the edge,
- the page color matches the theme (dark at night, light by day),
- axe finds no accessibility problems,
- no script error or console error was raised, and every file loaded.

A second test checks that no service worker was registered and that a second open still comes from the network, so a phone with the demo on its home screen gets the newest version every time it opens.

A picture of every screen is kept in the run's artifacts for 30 days.

## 3. Why this way

**The live link, not a local build.** The other browser tests check a build on the CI machine. This one checks what people actually open, after GitHub Pages has published it, so a bad publish, a missing file or a cache problem shows up too.

**Wait for the new version first.** GitHub Pages takes a minute or so to publish and can serve an old page for up to ten minutes. The wait script compares the live `index.html` with the one on `gh-pages`, asking with a new query string each time so the cache does not answer, and gives up after 20 minutes. A version that never appears fails the run but puts nothing back, because the check never looked at it.

**Two jobs: one checks, one writes.** The check job installs packages and runs the browsers with a read-only token. Only the second job can write, and it installs nothing, so no package install script ever sees a token that can change the demo. The second job waits in a queue of its own (`demo-live-act`), not the restore workflow's, because GitHub keeps only one waiting job per queue and a live check must never cancel a restore someone asked for. Every push to `gh-pages` is a plain push, so if two writers ever meet, the later push is refused rather than overwriting the other.

**The page opened is the one waited for.** The wait script and the browser both ask with the version's commit in the query string, so neither gets an old copy from the host's cache.

**Pass moves `demo-verified`; fail puts it back.** On a pass, the commit becomes `demo-verified` (chapter 39). GitHub itself moves the branch, through its API with `force=false`, so it only ever moves forward. The first real run tried a plain `git push` from the job's one-commit copy of `gh-pages`, and git refused ("fetch first"), because that copy did not hold the branch's current commit, so it could not show that the new commit comes after it. If a newer version was already marked verified, the older one leaves it where it is. On a fail, the workflow runs the same restore script as "Restore the demo", so the link goes back to the last version that passed. It does not put back when the failed version is already the verified one, because there is nothing better to go to, or when `gh-pages` has moved on since, because the newer version gets its own check. The version put back is not checked again by itself, because a push made by a workflow starts no new run; it is the version that passed last time.

**One retry.** The live site is on the open internet. One retry stops a dropped connection from pulling a good demo; a real fault fails both tries.

**Wait for each screen to settle.** A tab can lead on to another screen (Log asks who you are first). The check waits until the heading changes and then holds still for half a second, so it never measures a screen in passing. The first version measured too soon and failed on a good demo; that was the check's fault, not the app's, and it was fixed before this was merged.

**Pull requests test the check.** A pull request that changes the check runs it against a copy of `gh-pages` served at the same `/tummy-time-app/` path on the CI machine. It writes nothing.

**Proved both ways.** On a copy of today's demo it passed every run on the phone and desktop looks. The iPhone looks run in CI only (WebKit is not available on the build machine). With one stylesheet removed from a copy, it failed: the page scrolled sideways and the missing file was reported (HTTP 404). With a service worker added to a copy, the second test failed.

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

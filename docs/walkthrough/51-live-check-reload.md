# Why the live check failed on its first try: a reload that stopped its own files

The live demo check (chapter 41) failed its first try three times in a row, then passed on Playwright's retry two of those times. The note for the next session guessed a race: a pull request preview pushed to `gh-pages` starts a new GitHub Pages deploy, and files fail while Pages is still deploying. This chapter shows how the run history ruled that out, what the real cause was, and the one small change that fixes it.

**Where this stands.** One browser test changed, plus docs. Nothing in the app, the workflows or the data changed. The fix could not be run against the live site from here; the workflow's self-test runs it on the pull request, and the next publish runs it for real.

## 1. What was built

| Change | Where |
|---|---|
| The "no service worker" test waits for the first open to finish loading before it reloads, and waits again after the reload. Every "failed to load" line now says the browser's reason | `apps/web/e2e-live/live.spec.ts` |
| The live check section says what the test waits for and why; the preview bullet says what the run history shows | `docs/demo.md` |
| Step 3 of the next steps points at this branch | `HANDOFF.md` |

## 2. Why this way

### Look at the evidence before building the fix

The suggested fix was to make the workflow wait until the newest Pages build was finished before checking, and to mark a failed check "inconclusive" if a new build started during it. Before building that, the three failed tries were laid side by side with the Pages builds (the `pages-build-deployment` runs, listed with `gh run list -w pages-build-deployment`) and the `gh-pages` commits (times in UTC):

| Version checked | Its Pages build finished | First failure | Next Pages build started |
|---|---|---|---|
| `18693a3` | 16:11:05 | 16:15:35 (and the retry, 16:15:37) | 16:16:29 |
| `98b4170` | 16:30:45 | 16:31:53 | 16:33:40 |
| `c5b2181` | 21:20:20 | 21:22:09 | 21:28:17 |

In all three, no Pages build or deploy was running when the files failed. A race with Pages cannot explain them.

### What the failures have in common

1. **Always the same test.** Every failure is "no service worker: every open of the home-screen app asks for the newest files". The other test, which opens every screen, never failed.
2. **Always "failed to load", never an HTTP error.** The test records two kinds of problem: `HTTP 404: <file>` when the host answers with an error, and `failed to load: <file>` when the request never got an answer at all. Playwright's docs say a 404 is a finished request, not a failed one. A file missing during a deploy would show as `HTTP 404`. None did.
3. **Always the files a page loads late.** The screen code split into its own file (`ContentRoutes-….js`, `pathways-….js`, `recorder-….js`), the font, and the pictures. The page shows its heading before these arrive.
4. **The test reloads the page right after the heading shows.** That is how it checks that no service worker took over on the second open.

Put together: the heading appears, the test reloads at once, and the browser stops every file still on its way. Each stopped request fires Playwright's `requestfailed` event, which the test records as "failed to load". Only the first project, phone-day, ever failed. That fits the files being slowest for the first browser to ask for them; a likely reason is that the host's cache is cold for brand-new files and warm by the retry, but the logs do not show it. On `18693a3` the retry was slow too, so the check failed twice: it took a good demo down and put the older verified version (`35a3f4e`) back, though nothing was wrong with the new one.

### The fix: wait, do not loosen

`page.waitForLoadState("networkidle")` waits until the page has made no network request for half a second. Half a second of quiet is close to, but not a promise of, every file being done: a file asked for after a longer pause could still be on its way. Here the late files are asked for as the first screen draws, so waiting for quiet should let them finish before the reload. Called again after the reload, it gives a file of the second open that fails the same chance to be seen before the test checks its list. No file is ignored, no error is filtered out, and the number of retries stays at one. The test is stricter than before. Two tests in `e2e-demo/` already use the same wait before taking pictures.

### What was not built, and why

Waiting for Pages to finish deploying would have added a script, an API call and a new token permission (`pages: read`) to fix something the history shows did not happen. It also could not have helped: the Pages build was already finished in every case. If a real failure during a deploy is ever seen (an `HTTP 404` line in the report while a Pages build is running), that is the time to add it.

The run history also answers an older question in `docs/demo.md`: pushes made with the workflow's own token (previews, put-backs) start no live check. Only the three publishes made by a person did.

## 3. The steps, in order, old -> new

1. Listed the live check runs (`gh run list --workflow demo-live-check.yml`) and read each failed one's log (`gh run view <id> --log`), looking for the failing test and its list of problems.
2. Listed the Pages builds (`gh run list -w pages-build-deployment`) and the `gh-pages` commits (`git log origin/gh-pages`), and compared the times (the table above).
3. `live.spec.ts`, old: `await page.reload();` straight after the service worker count. New: `await page.waitForLoadState("networkidle");` first, with a comment saying why.
4. `live.spec.ts`, old: the manifest was fetched straight after the reload checks. New: another `waitForLoadState("networkidle")` first.
5. `live.spec.ts`, old: a failed request was logged as `failed to load: <file>`. New: the browser's reason is added, such as `net::ERR_ABORTED` for a request the page stopped itself, so the next report says which kind it was instead of leaving it to be worked out.
6. `docs/demo.md` and `HANDOFF.md`: as in section 1.

## 4. Build it yourself, and run it

Run in a terminal in the repo folder:

```
pnpm install --frozen-lockfile
pnpm --filter @tummy/web exec playwright install chromium webkit
LIVE_URL=https://ferrelldevin.github.io/tummy-time-app/ pnpm --filter @tummy/web test:e2e:live
```

To see the old failure for yourself, remove the first `waitForLoadState` line and throttle your network (or run right after a new publish, when the host's cache is cold): the first project's "no service worker" test fails with "failed to load" lines and no HTTP status. Put the line back and it passes.

## Credits

No new libraries or assets. `waitForLoadState` is part of Playwright, already in the project (see `CREDITS.md`).

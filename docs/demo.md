# The client demo build

A version of the app that runs with **no server at all**, so it can be shown from any plain web host (a Claude Artifact link, GitHub Pages, a laptop). It is the real app's screens and code, with one difference: the API is pretended inside the browser, on made-up sample data.

It is a demo, not a pilot. Nothing a person types leaves their browser. Every lesson and warning sign is a placeholder until the client's clinician signs it off.

## Build it and open it

Runs in: Git Bash (or any terminal), from the repo root

```bash
pnpm install
pnpm build:demo                                    # writes apps/web/dist-demo/
DEMO=1 pnpm --filter @tummy/web exec vite preview --port 4175
```

Open http://127.0.0.1:4175 on your computer, or the same port on your computer's network address from a phone on the same Wi-Fi.

Check it like a user would (three phone sizes, axe on every screen, a screenshot of every screen day and night, no security-policy errors):

```bash
pnpm test:e2e:demo     # set PW_CHROMIUM_PATH if Chromium is installed somewhere else
```

## What is different from the real build

| | Real build (`pnpm build`) | Demo build (`pnpm build:demo`) |
|---|---|---|
| API | Fastify + PostgreSQL on the server | `apps/web/src/demo/demo-server.ts` answers `/api/*` inside the page, using the same shared Zod schemas |
| Data | The database | The browser's `localStorage` (key `tummy-demo-server`), four-week sample log from `apps/web/src/demo/sample-data.ts` |
| Routing | `BrowserRouter` (real addresses) | `MemoryRouter` (the address bar never changes, so any static host and an iframe both work) |
| Offline | Service worker | None. A demo should never be stuck on an old copy |
| New versions | The service worker's update check (`src/update/updater.ts`) | `src/update/demo-version.ts`: on start and on coming back to the front, it fetches the page again and reloads if the build changed (any `assets/` file the page names, or the build label), never under a running timer, over typed text or over picked answers not yet saved. At most one reload per version per 10 minutes, so it cannot loop. The reload reopens the screen the person was on (`sessionStorage`, see `docs/data-map.md`) |
| Test-site words | Only on the test site, in the popover of the header's "Draft" badge | Always: "Test site. Sample data.", in the same popover |
| File paths | `/` | `./` (works from any folder) |

The switch is the `DEMO=1` environment variable, which `apps/web/vite.config.ts` turns into the constant `__DEMO__`. The pretend server, the sample data and the demo panel sit behind `if (__DEMO__)` and are loaded with `import()`, so the real build drops them. Two small things do stay in the real build, unused: the demo's sentences in `strings/en.ts` and one `__DEMO__ ?` choice on Home. To prove it:

```bash
pnpm --filter @tummy/web build && grep -rl "tummy-demo-server" apps/web/dist || echo "no demo code in the real build"
```

## Sample sign-in

The About screen shows it, with a **Reset the demo** button.

- Family code: `DEMQ 2345 TEST`
- PIN: `246810`

These open a made-up family with four made-up weeks of tummy time that start short and grow, with a few days off. The sample family has no owner, so its Account screen offers "Add your own sign-in", which asks for the PIN again. Signing in with its code first asks "Who is using this phone?": pick Jordan, Nana or Alex (made-up sample caregivers who have done the basics), or tap "I'm new here" to see the short start a new caregiver gets. The sample log shows "By Jordan", "By Nana" or "By Alex" on each entry (mornings, afternoons and evenings). A demo saved by an older build gets the current sample family on its next visit, keeping what the viewer added, and Account opens "Who is logging". Making a new family also works, with the code alone or with an email and password (ADR 0014); it lives only in that browser. Use a made-up email such as `sam@example.test`: the pretend server keeps it in plain text in `localStorage`, like the PINs. It never saves the password: that stays in the page's memory, so after a reload the first password of 15 or more letters for that email becomes its password again. There are no "Sign in with" buttons in the demo, and "Forgot your password?" says reset mail is not ready, as on a server with no mail service.

To see a helper's view: create a family with an email, open "Share with a caregiver", set a PIN, sign out, then sign in with that family code and PIN.

## Hosting it

`apps/web/dist-demo/` is a folder of plain files. Any static host serves it.

- **Claude Artifact** (what was used for the first client link): publish `index.html` with every other file in the folder as a supporting file at the same path. `scripts/build-demo.mjs` already escapes one character that the Artifact host refuses (see the comment at the top of that file).
- **GitHub Pages** (the public demo link): the `gh-pages` branch holds the built folder. To publish, build from `main`, replace the branch's files with `apps/web/dist-demo/` but keep the `pr-preview/` folder (the pull request previews), and push it as a new commit, never a force push. Publish only when Devin asks, because the client sees this link. Build in a git checkout of `main`: About then reads "Version:" and `main`'s short commit (`git rev-parse --short=7 HEAD`), so you can check the link shows the build you meant (walkthrough chapter 35).

### Putting back a checked demo

If a new build on the public link is broken, put back the last one that was checked. It takes one step and works from a phone.

1. Open the repository on GitHub (website or GitHub app), then **Actions**, then **Restore the demo**.
2. Press **Run workflow**. Leave the box as `demo-verified` and press **Run workflow** again.

Within about ten minutes the link shows the checked version again. Nothing is deleted: the broken build stays in the `gh-pages` history.

Two kinds of branch hold a checked copy of the `gh-pages` files:

| Branch | What it holds | Who moves it |
|---|---|---|
| `demo-verified` | The newest `gh-pages` commit that was opened on the live link in a real browser (phone and desktop width, day and night) and worked | The **Live demo check** workflow, after a pass. By hand, after checking a version yourself: `git push origin <gh-pages commit>:refs/heads/demo-verified` from a full clone |
| `restore/<name>` | A fixed restore point that never moves, such as `restore/demo-live-2026-12-15` (the demo the client saw before the 15 December call) | Nobody, once made |

To go back further than the last check, type a `restore/` branch name in the box instead. The workflow refuses any other branch, and any branch without an `index.html` at its root. The rule is in `scripts/restore-demo.sh`, tested by `apps/web/tooling/restore-demo.test.ts`.

The demo lives in a folder on both hosts (`/tummy-time-app/` on GitHub Pages), so `scripts/build-demo.mjs` also rewrites the copied `manifest.webmanifest`: every address that starts at the root (`/`, `/icons/…`) is made relative (`./`, `./icons/…`), or "Add to Home Screen" would open the host's root and find no icons. `id` is dropped, because the standard reads it from the host's root even when it is relative; the browser then uses `start_url`. The rule is in `scripts/demo-manifest.mjs`, tested by `apps/web/tooling/demo-manifest.test.ts`. After the rewrite, a separate check walks every value in the file, and the build stops if any address still starts at the root. The demo browser tests read the built file again. The real build keeps its root addresses, because it is served from the root.

Before sharing a link with anyone outside the team, read it once as the client would: the "Draft" badge is in the header and its popover says "Test site. Sample data.", the Draft tag is on each draft lesson, the draft label is on When to call and the crying coach, and there are no dates.

## After every change to the live link

The **Live demo check** workflow runs by itself each time GitHub Pages publishes the `gh-pages` branch. It waits until the public link shows the new version, then opens it on a phone, an iPhone (WebKit, the engine under Safari) and a desktop screen, each in the day and the night theme. On every screen in the bottom bar it checks that the screen opens, fits with no sideways scrolling, matches the theme, loads every file, raises no errors and passes axe.

- **Pass:** that `gh-pages` commit becomes `demo-verified`, the version "Restore the demo" puts back.
- **Fail:** the last verified version is put back on the link at once, as a new commit. The failed version stays in the history; the run's artifacts hold a picture of every screen and the report.

The "no service worker" test opens the demo, then opens it again. It waits until the first open has finished loading every file before it reloads, and again after the reload. Reloading sooner stops the files still on their way (the screen code, the font, the pictures), the browser reports each one as a failed load, and the check fails on a good demo. That happened on the first try of three live checks, and once on both tries, so the check took a good demo (`18693a3`) down and put the older verified version (`35a3f4e`) back (walkthrough chapter 51).

It can also be run by hand: Actions, "Live demo check", "Run workflow". To check without putting anything back, untick the box. The check itself is in `apps/web/e2e-live/live.spec.ts`; run it from your computer with `LIVE_URL=https://ferrelldevin.github.io/tummy-time-app/ pnpm --filter @tummy/web test:e2e:live`.

## A preview link for every pull request

Each pull request from this repository gets its own copy of the demo at

`https://ferrelldevin.github.io/tummy-time-app/pr-preview/pr-<number>/`

The **Demo preview** workflow builds the pull request's demo, copies it into that folder on `gh-pages` as a new commit, and posts the link once on the pull request (the same comment is updated on every push). The public demo at the root is never touched. When the pull request closes, the folder is removed. Pull requests from forks and from Dependabot get no preview, because publishing needs a token that can write.

Putting back a checked demo ("Restore the demo") changes only the demo at the root and keeps the `pr-preview/` folder as it is.

Three things to know:

- Previews share the address `ferrelldevin.github.io` with the public demo, so they share the browser's saved data (sample sign-in, plan, log). Open a preview in a private window, so a change in a pull request cannot leave the public demo in a strange state on that phone. The app installed on the home screen keeps its own data on an iPhone.
- A preview push is made with the workflow's own token, and GitHub starts no new workflow run from such a push, so the live check does not run after it (the run history shows checks only after publishes made by a person); `demo-verified` stays on the last root version that was checked. That is safe: the root has not changed, and putting back a checked demo keeps the `pr-preview/` folder. A preview that lands while a check of a broken demo is running does not stop the put-back either, because the put-back compares the demo at the root, not the whole commit.
- GitHub Pages builds the site about ten times an hour at most. Every preview push is one build, so many pushes in a row can delay a publish of the public demo by a few minutes.

## Where the pieces are

| What | File |
|---|---|
| Pretend API | `apps/web/src/demo/demo-server.ts` (+ `demo-server.test.ts`) |
| Sample week | `apps/web/src/demo/sample-data.ts` |
| Demo panel on About | `apps/web/src/pages/DemoPanel.tsx` |
| Switch | `apps/web/vite.config.ts`, `apps/web/src/main.tsx` |
| Looks for a newer published demo | `apps/web/src/update/demo-version.ts` (+ `demo-version.test.ts`) |
| Build script | `scripts/build-demo.mjs` |
| Putting back a checked demo | `.github/workflows/demo-restore.yml`, `scripts/restore-demo.sh` |
| Browser tests | `apps/web/playwright.demo.config.ts`, `apps/web/e2e-demo/demo.spec.ts` |
| Live check | `.github/workflows/demo-live-check.yml`, `apps/web/playwright.live.config.ts`, `apps/web/e2e-live/live.spec.ts`, `scripts/wait-for-live.sh` |
| Pull request previews | `.github/workflows/demo-preview.yml`, `scripts/publish-preview.sh` (+ `apps/web/tooling/publish-preview.test.ts`), `scripts/preview-comment.sh` |

The student-level chapter is `docs/walkthrough/09-client-demo.md`.

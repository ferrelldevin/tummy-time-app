# Client demo: the app with a pretend server

This chapter explains the demo built to show the client: how the same app runs with no server, how "Getting started" turns four answers into a plan, how lessons got quick checks, how the "Baby crying?" coach works, and how all of it was checked. Read it with the code open. Section 5 tells you how to run it.

**Where this stands.** Built in one overnight session on branch `demo-client-preview` (draft pull request, stacked on Block 8). Checked by automated tests in a real browser at two phone sizes. Not yet checked on a real phone or with a screen reader by a person. Every lesson and warning sign is a placeholder: no clinician has read them.

**This is not a Stage B block.** Stage B (Blocks 9 to 16) waits for the client's answers. This demo borrows early drafts of Blocks 11, 12 and 13 so the client has something real to react to. Expect most of it to change after the first meeting.

## 1. What was built

| Piece | Where | Has it run? |
|---|---|---|
| Demo build switch (`DEMO=1`) | `apps/web/vite.config.ts`, `apps/web/src/main.tsx`, `scripts/build-demo.mjs` | Yes, built and served, and tested |
| Pretend API in the browser | `apps/web/src/demo/demo-server.ts` | Yes: unit tests and the demo browser tests |
| Sample week of tummy time | `apps/web/src/demo/sample-data.ts` | Yes |
| Getting started (4 questions, one per screen) | `apps/web/src/pages/start/GettingStarted.tsx` | Yes |
| Corrected age as a range | `apps/web/src/plan/corrected-age.ts` | Yes, with its own tests |
| Plan: which lessons, in what order | `apps/web/src/plan/pathways.ts`, `store.ts` | Yes |
| 10 draft lessons, with quick checks | `content/lessons/*.md`, `packages/shared/src/content.ts` | Yes. All marked PLACEHOLDER |
| Quick check (one question, explained answer) | `apps/web/src/components/QuickCheck.tsx` | Yes |
| "Baby crying?" coach | `apps/web/src/pages/BabyCrying.tsx` | Yes |
| Week chart | `apps/web/src/pages/log/WeekChart.tsx`, `log/week.ts` | Yes |
| New look: font, colors, icons, drawings, motion | `apps/web/src/design/`, `components/Icon.tsx`, `Illustration.tsx`, `styles.css` | Yes, with contrast tests and axe |
| Night theme (follows the phone's dark mode) | `apps/web/src/design/tokens.css` (dark block), `index.html` | Yes: contrast of every pair in both themes (`tokens.test.ts`), axe in dark mode in the demo browser tests |
| Demo browser tests | `apps/web/e2e-demo/demo.spec.ts` | Yes, the whole click path, the screen reader and phone checks, and the built manifest, each run on 3 phone sizes |

## 2. Why this way

**The demo is the real app, not a mockup.** A mockup in a design tool is quicker, but it is thrown away, and it can promise things the code cannot do. Here the client taps the same screens the team will keep building. When she says "move this", the change lands in the real code.

**A pretend server, not a fake app.** The screens already talk to the API with `fetch("/api/...")`. The demo swaps in a small function that answers those same calls from the browser's own storage. The screens do not know the difference. Think of it like a flight simulator: the cockpit is real, only the sky is pretend. The answers are checked with the same Zod schemas the real API uses (`packages/shared`), so a screen cannot rely on an answer the real server would never give.

**Why `MemoryRouter`.** The real app uses real addresses like `/lessons/safe-setup`. A static host only has one file, `index.html`, so reloading `/lessons/safe-setup` would be "not found". `MemoryRouter` keeps the current screen in memory and never changes the address bar. The cost: the browser's back button leaves the demo instead of going back a screen. The app's own back links still work.

**Why no service worker in the demo.** A service worker keeps an old copy of the app on the phone. That is good for families with bad signal and bad for a demo you are fixing an hour before the meeting.

**Why the real build cannot contain the demo.** `__DEMO__` is a constant Vite writes into the code at build time. In the real build it is `false`, so `if (__DEMO__) { ... }` is dead code and the bundler removes it, and the `import("./demo/demo-server")` inside it is never bundled. `docs/demo.md` has the `grep` that proves it.

**Ranges, not dates.** The project rule is to collect the least data possible. "Getting started" never asks for a birth date or due date. It asks "How old is your baby now?" with ranges (less than 1 month, 1 to 2 months, ...) and "How early was your baby born?" with ranges of weeks (34 to 36, 28 to 33, before 28). Corrected age then comes out as a range too, which is honest: from ranges you cannot get one exact number.

**Lesson order lives in the lesson files.** Each lesson file says its own `order`, `pathways` tags, `minutes`, drawing and quick checks. The code only decides which tags apply to a family. Adding a lesson is still "add a file" (`docs/adding-a-lesson.md`).

**Placeholders you can see.** A step that needs the care team's words is written `CARE TEAM: ...` in the lesson file and shows on screen as a marked gap, not as advice. A video that is planned shows as a "video goes here" slot. A test fails the build if any lesson stops being `status: placeholder` without a sign-off.

**A night theme, because of 3 AM.** Parents of babies born early use this app in a dark room, often at night. A white screen there is glaring and can wake the baby. The phone already knows whether its owner wants dark mode, so the app follows that setting with `@media (prefers-color-scheme: dark)`. Only the color tokens change; every component already uses tokens, so no component code changed. The contrast test now checks every text pair twice, once per theme, and fails if a night color is too faint.

**The big button never hits a wall.** Home's first button is "Start tummy time". Before, a signed-out person tapped it and got the Welcome (sign-in) screen, the opposite of what the button says. Now the route checks the session: signed in, it opens the timer that saves to the log; signed out, it opens the same timer face, says up front that the time will not be saved, and offers "Sign in to keep a log". The timer was already memory only (`src/log/timer.ts`), so the signed-out version stores nothing new and needs no change to the data map. The shared parts (`useTimerView` and `TimerFace` in `StartTummyTime.tsx`) mean the two screens cannot drift apart.

**A test that passes too early proves nothing.** The "nothing scrolls sideways at 200% text" check once failed, then passed on a rerun. That looked like a flaky test. It was a real bug: the check measured right after each tap, before the new screen had loaded, so most runs measured the old screen. Once it waited for each screen's heading, it failed every time, and showed the Baby crying circle was 352 px wide on a 320 px phone. The lesson: when a test fails once and then passes, find out what it measured, before calling it flaky. Two small CSS rules fixed it (`width: min(11rem, 80%)` with `aspect-ratio: 1` on the circle, `max-width: 100%` on `.btn`), and `sidewaysOverflow` in `e2e/layout.ts` now also checks every box against the screen edge, because a card that clips its content hides overflow from the page's scroll width.

**Motion only when asked for.** All animation sits inside `@media (prefers-reduced-motion: no-preference)`. A phone set to reduce motion gets none. A browser test checks it.

## 3. The steps, in order

1. **Took "before" screenshots** of the Block 8 app on a phone-sized browser, for the report.
2. **Added the demo switch.** `DEMO=1` in `vite.config.ts` sets `__DEMO__`, output folder `dist-demo`, relative paths (`base: "./"`), no PWA plugin. Declared `__DEMO__` in `globals.d.ts` so TypeScript knows it.
3. **Wrote the pretend server.** `handle(method, url, init)` matches the routes the app uses (sign-up, sign-in, session, sign-out, logs sync), checks bodies with the shared schemas, and returns `Response` objects with the same error codes as the real API. `installDemoServer()` wraps `window.fetch`: `/api/*` goes to `handle`, everything else goes to the real `fetch`. A 120 ms delay makes loading states visible, as on a real network.
4. **Published a first skeleton** to a private link to prove the host would accept it. It refused one file: the YAML library writes the character U+FFFD into the bundle. `scripts/build-demo.mjs` now rewrites it as the escape `\uFFFD`, which is the same character to JavaScript.
5. **Wrote corrected-age math first, with tests.** Age since birth minus weeks born early, in weeks, as `[min, max]`. If even the oldest answer is before the due date, it says so instead of showing a negative age.
6. **Wrote the plan.** `tagsFor(profile)` turns answers into tags; `planFor(profile, lessons)` keeps the lessons with a matching tag, in file order, and moves a crying lesson to second when the family said "my baby cries".
7. **Extended the lesson schema** in `packages/shared/src/content.ts`: `checks` (up to 3; 2 to 4 choices each; exactly one right; an explanation), `order`, `minutes`, `illustration`, `videoPlanned`. Then wrote 10 draft lessons.
8. **Built the screens**: Getting started, Your plan, the new Home, Lessons, the lesson view with quick checks and "Mark as done", the crying coach, the week chart, the About demo panel.
9. **New design tokens**: a softer palette, each color pair checked for contrast in `tokens.test.ts`; the Atkinson Hyperlegible Next font served from our own files (the rules forbid fonts from other servers).
10. **Tests**: unit tests for every new screen with axe, and a new demo browser suite that taps the whole path on a 393 px and a 320 px phone, runs axe on every screen, checks 200% text causes no sideways scrolling, checks reduced motion, and fails on any console or security-policy error.
11. **Fixed what the tests found**: cards that overflowed at 320 px (grid columns need `minmax(0, 1fr)`), a duplicate link name, a label that did not match its visible text, and a readability check that should skip the credits line.
12. **Walked the demo as a first-time viewer** and found the sign-in wall behind Home's big button. Split the timer screen into a shared face plus two wrappers (`StartTummyTime` saves, `TryTummyTime` does not), routed between them with `SignedInOr` in `App.tsx`, and changed the tests that expected Welcome on that address to expect the timer.
13. **Ran the whole gate** (lint, types, all unit tests, both browser suites, bundle size) and opened the draft pull request.

## 4. Build it yourself

The key idea in 15 lines. A pretend server is just a function in front of `fetch`:

```ts
const realFetch = window.fetch.bind(window);

window.fetch = async (input, init) => {
  const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
  const path = new URL(url, location.href).pathname;
  if (!path.startsWith("/api/")) return realFetch(input, init);   // not ours: pass through
  if (path === "/api/health") return Response.json({ ok: true });
  return Response.json({ error: "not_found" }, { status: 404 });
};
```

- Every screen still calls `fetch("/api/health")`. It just never leaves the page.
- The real file adds storage, schemas and the rest of the routes. Read `handle()` in `demo-server.ts` next to the real routes in `apps/api/src/auth/` and `apps/api/src/logs/` and compare one route.

Try the corrected-age math by hand. A baby who is 2 to 4 months old (9 to 17 weeks) and was born at 28 to 33 weeks (7 to 12 weeks early): youngest corrected age = 9 - 12 = below 0, so 0; oldest = 17 - 7 = 10 weeks. 10 weeks is 2 whole months (10 x 12 / 52 = 2.3, rounded down), so the app says "About 0 to 2 months". Now open `corrected-age.test.ts` and find the same case.

## 5. Open it and follow along

Runs in: Git Bash, from the repo root

```bash
git fetch origin demo-client-preview
git switch demo-client-preview
pnpm install
pnpm build:demo
DEMO=1 pnpm --filter @tummy/web exec vite preview --port 4175
```

Open http://127.0.0.1:4175. Press F12 and switch on the phone view (the phone icon) to see it at phone size.

Follow this path while reading the code:

1. Home -> **Get started**. Answer the four questions. Open `GettingStarted.tsx` beside it.
2. **Your plan** shows the corrected-age range and your lessons. Change an answer (About -> Start over on this phone) and watch the order change. That is `planFor`.
3. Open a lesson. Find its file in `content/lessons/`. The `CARE TEAM:` line is the marked gap on screen.
4. Answer a quick check wrong, then right. Read `QuickCheck.tsx`.
5. Home -> **Baby crying?** Read `BabyCrying.tsx`: it is a small state machine (breathe, try one idea, better or still crying).
6. About -> sign in with the sample family (code and PIN are shown there) and open **Log** to see the week chart.
7. In DevTools, Application -> Local storage: `tummy-plan` and `tummy-demo-server` are everything the demo keeps.

Run the checks:

```bash
pnpm --filter @tummy/web test      # unit tests, including the new screens
pnpm test:e2e:demo                 # the demo in a real browser, two phone sizes
```

## 5a. Later fix: the manifest in a folder

The first GitHub Pages link served the demo from `/tummy-time-app/`, but the copied `manifest.webmanifest` still said `"start_url": "/"` and `"src": "/icons/icon-192.png"`. A browser reads those from the site's root, so "Add to Home Screen" would open the wrong page and find no icons. Vite's `base: "./"` fixes addresses in `index.html` and the bundles, but it does not touch a file copied from `public/`.

The fix is one more step at the end of `scripts/build-demo.mjs`, with the rule in its own small file so a test can call it.

The build script, old -> new:

```js
// old: the build ended after the U+FFFD escape; the manifest was copied as is

// new: scripts/build-demo.mjs, last step
const manifestFile = join(web, "dist-demo", "manifest.webmanifest");
const manifest = relativeManifest(JSON.parse(readFileSync(manifestFile, "utf8")));
const left = rootAddresses(manifest);
if (left.length > 0) {
  throw new Error(`build-demo: manifest still has root addresses: ${left.join(", ")}`);
}
writeFileSync(manifestFile, `${JSON.stringify(manifest, null, 2)}\n`);
```

The built manifest, old -> new:

```json
// old: dist-demo/manifest.webmanifest, copied as is
"id": "/",
"start_url": "/",
"scope": "/",
"icons": [{ "src": "/icons/icon-192.png", ... }]

// new: rewritten by relativeManifest() in scripts/demo-manifest.mjs
"start_url": "./",
"scope": "./",
"icons": [{ "src": "./icons/icon-192.png", ... }]
```

Three details matter:

1. `relativeManifest()` rewrites each member that holds an address: `start_url`, `scope`, icons, and also shortcuts, screenshots and the share, file and protocol handlers, in case they are added later.
2. `id` is dropped, not rewritten. The manifest standard reads `id` from the host's root, so `"./"` would still mean the whole `github.io` host. With no `id`, the browser uses `start_url`, which is the demo's folder.
3. `rootAddresses()` does not reuse that list. It walks every value in the file, so a member nobody listed still stops the build. `//host/x` names another host, so it is not counted as a root address and is not rewritten.

The rule itself is short (from `scripts/demo-manifest.mjs`):

```js
// "/x" starts at the host's root; "//host/x" names another host
const atRoot = (value) => typeof value === "string" && /^\/(?!\/)/.test(value);
const fix = (url) => (atRoot(url) ? `.${url}` : url);

// the build's check: look at every value, not a list of known members
const walk = (value) => {
  if (atRoot(value)) found.push(value);
  else if (value && typeof value === "object") Object.values(value).forEach(walk); // lists too
};
```

The check cannot tell an address from other text, so any text that starts with one slash stops the build. That is on purpose: it is better to stop and look than to publish a broken demo.

To check it yourself, from the repo root:

1. `cd apps/web && npx vitest run tooling/demo-manifest.test.ts` runs the rule's tests.
2. `cd ../.. && pnpm build:demo` builds the demo. Then open `apps/web/dist-demo/manifest.webmanifest`.
3. In CI, `e2e-demo/demo.spec.ts` asks the demo server for the manifest and runs the same check on the file it sends.

## 6. What is still not proven

- Not used on a real phone by a person, and no VoiceOver or TalkBack pass.
- The lessons, warning signs and quick-check answers are drafts from general public guidance. A clinician must rewrite or approve every one.
- Pathways, the four questions and their ranges are our guesses until the client answers.
- The `tummy-plan` storage row in `docs/data-map.md` waits for Devin's OK.
- The drawings are decoration. They do not show correct positions.

Written with AI assistance and reviewed by Devin Ferrell.

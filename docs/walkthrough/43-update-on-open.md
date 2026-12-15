# The installed demo picks up a new version when it is opened

The public demo on GitHub Pages is a folder of plain files with **no service worker** (chapter 09). That was on purpose: a demo should never be stuck on an old copy. But a phone that added the demo to its home screen could still be stuck. This chapter adds a small check so a newly published demo shows up when the app is opened: once, with no reload loop, on the screen the person was on, and never over something they were in the middle of.

**Where this stands.** The check is in the demo build only; the real app keeps its own update check (chapter 07). One change reaches the real app too: an answer the person picked in a form that is still open now counts as unsaved, so neither update check reloads over it. One new stored item, demo only: a `sessionStorage` key, listed in `docs/data-map.md` and **waiting for Devin's OK** before merge. No routes or screen text changed.

## 1. The problem, traced

What happened before this change, the first time an installed demo is opened after a new publish:

| How the app opens | What the phone did | What the person saw |
|---|---|---|
| Cold start (the phone had closed the app) | Asked GitHub Pages for the page. Pages sends `Cache-Control: max-age=600`, so within 10 minutes of the last visit the phone may reuse its copy | Usually the new version; the old one if opened again within 10 minutes |
| Brought back from memory (iPhone home screen apps nearly always; Android when the app is still in the recent apps list) | Nothing. The page that was already in memory just comes back to the front | **The old version**, until the phone happens to close the app, which can take days |

Root cause: once the demo page was loaded, nothing in it ever looked for a newer version. The real app has `updater.ts` for that, but it works through the service worker, which the demo does not have.

The first version of this fix had four gaps, found in review:

| Gap | Why it happened |
|---|---|
| It could reload on every start | Any difference counted as "newer". If the check and the page load were answered by two different CDN copies (one new, one old), every start saw a difference |
| A reload undid the person's tap and lost their screen | A screen change counted as a safe moment, but it fires after the move; demo screens live in memory (`MemoryRouter`), so the reload opened Home, even after a tap on When to call |
| A change to the styles alone was missed | Only the main script's name was compared, and Vite does not rename the script when only the CSS changes |
| The browser test could pass or fail by chance | It set up its pretend host after the page had loaded, racing the start check |

## 2. What was built

| Change | Where |
|---|---|
| The version check: on start, on each return to the front, and when Safari restores the page from its back/forward cache, fetch the page again and compare builds | `apps/web/src/update/demo-version.ts` |
| A build is every `assets/` file the page names (scripts, preloads, styles), plus the `<meta name="tummy-build">` label when both pages have one | `demo-version.ts` (`buildOf`, `sameBuild`) |
| Back-off: at most one reload toward a version per 10 minutes, kept in `sessionStorage` | `demo-version.ts`, `apps/web/src/update/demo-session.ts` |
| The screen is kept across the check's own reload and reopened, once | `demo-session.ts`, `apps/web/src/update/DemoScreenWatch.tsx`, `apps/web/src/update/updates.ts`, `apps/web/src/main.tsx` |
| A screen change is no longer a reload moment in the demo | `updates.ts` |
| Picked answers in an open form count as unsaved (both apps) | `apps/web/src/update/typed-text.ts`, `updates.ts`, `can-update.ts` (comment) |
| Unit tests: same build, code change, styles-only change, label change, screens opened since load, timer, typed text, offline, failed fetch, not the app, back/forward cache, two shows at once, the loop cases, the kept screen, picked answers | `demo-version.test.ts`, `demo-session.test.ts`, `typed-text.test.ts` |
| Browser tests: exactly one reload on the same screen; a host whose copies disagree gets one reload and no loop; Getting started answers hold the reload back | `apps/web/e2e-demo/demo.spec.ts` (last three tests) |
| The new stored item | `docs/data-map.md`, "On the phone" |

## 3. Why this way

**What the check can and cannot see.** The check uses `fetch(page, { cache: "no-cache" })`. That makes the **phone** ask the host instead of reusing its own copy. It does **not** get past GitHub Pages' CDN (Fastly), which may answer from its own copy and may ignore the request's no-cache. So after a deploy, the new version can take up to about **10 minutes** (`max-age=600`) to reach a phone. No `?v=` cache-buster is added to the page load: it would leave a different address in the installed app.

**A build is its list of files.** Vite puts a hash of each file's contents in its name (`index-7oTbxDH5.js`, `index-DSkcDUnL.css`), and `index.html` names them. A change to the code renames a script; a change to the styles alone renames only the style sheet. So the check compares every `assets/` file named in the page, and also the build label in `<meta name="tummy-build">` when both pages have one (it says "local" today; PR 91 makes it the commit's short id).

**"Every file the host names is already here", not "the lists are equal".** As the person opens screens, Vite adds `<link>` tags for the code those screens need. So the running page always names more files than its own HTML did. Asking "is every file in the host's page already on this page?" stays true for the same build and turns false for any changed file.

**One reload per version per 10 minutes.** Each version the check reloads toward, and each version the page is found running, is written down with the time, for this browser session. The check does not reload toward a version it noted in the last 10 minutes. So:

| Case | What happens |
|---|---|
| New version, all copies agree | One reload; the new page finds itself up to date |
| The check sees the new version, the page load gets the old copy | One reload, then no more; it tries once more after 10 minutes, when every copy has refreshed |
| After updating, an old copy answers the check | No reload back: the old version was noted as run |
| A second new version is published | One reload toward it: it is a different version |
| The demo is put back to an older version (chapter 39) | It is reloaded toward after 10 minutes at most |

If the browser blocks `sessionStorage` (some private modes, sandboxed frames), the check does not start at all, because nothing could then stop a loop.

**The person keeps their place.** Right before its own reload, the check saves the screen the person is on (`/lessons`, for example). The next start reads it back once, deletes it, and opens `MemoryRouter` there instead of Home. A saved screen older than one minute is ignored, so it only ever follows the check's own reload.

**Reload only at start and on return to the front.** A screen change fires after the move, so a reload then would throw away the very tap that caused it. In the demo, only a start, a return to the front, or a page restored from Safari's back/forward cache (`pageshow` with `persisted`) can reload.

**The same safety rule as the real app, a bit wider.** `canUpdateNow()` (`src/update/can-update.ts`) still says: never while a tummy time is being timed, never during a save, never over typed text. Now a picked answer counts too: a radio button, checkbox or list choice the person picked, while its form (or, with no form, its group of choices) is still on screen. Getting started keeps all four steps in one form until Finish, so an answer picked on step 1 still holds the reload back on step 3.

**Careful when unsure.** No reload when the phone is offline, when the fetch fails, when the page that comes back has no app script (another host's wrapper page, for example), or when the running page's own build cannot be read.

## 4. Each change, old -> new

`apps/web/src/update/demo-version.ts`: what counts as "newer"

```ts
// old: one name, any difference
const mine = deps.current(); // "./assets/index-OLD.js"
const theirs = await deps.latest();
if (theirs !== null && theirs !== mine) newer = true;
```

```ts
// new: every assets/ file plus the label, and never the same version twice in 10 minutes
const mine = deps.current(); // { label, assets: [...] }
const theirs = await deps.latest();
if (theirs === null) return;
const key = buildKey(theirs);
if (sameBuild(mine, theirs)) {
  target = null;
  note(key); // running it: an old copy cannot pull the page back to it
  return;
}
target = recentlyNoted(key) ? null : theirs;
```

`apps/web/src/update/demo-version.ts`: the reload

```ts
// old
function atSafeMoment() {
  if (!newer || reloading || stopped) return;
  if (!canUpdateNow(deps.safety())) return;
  reloading = true;
  deps.reload();
}
```

```ts
// new
function reloadIfSafe() {
  if (target === null || reloading || stopped) return;
  if (!canUpdateNow(deps.safety())) return;
  reloading = true;
  note(buildKey(target)); // the back-off record
  deps.beforeReload(); // keep the screen
  deps.reload();
}
```

`apps/web/src/update/updates.ts`: a screen change

```ts
// old
export function screenChanged(): void {
  updater?.screenChanged();
  demoCheck?.screenChanged();
}
```

```ts
// new
export function screenChanged(): void {
  updater?.screenChanged();
}
```

`apps/web/src/main.tsx`: the demo's router

```tsx
// old
const Router = __DEMO__ ? MemoryRouter : BrowserRouter;
// ...
<Router>
  <App />
</Router>
```

```tsx
// new
const routed = __DEMO__ ? (
  <MemoryRouter initialEntries={demoStartEntries()}>
    <DemoScreenWatch />
    <App />
  </MemoryRouter>
) : (
  <BrowserRouter>
    <App />
  </BrowserRouter>
);
```

`apps/web/src/update/updates.ts`: the safety rule's input

```ts
// old
typedText: hasTypedText(),
```

```ts
// new
typedText: hasTypedText() || hasUnsavedPicks(),
```

`apps/web/src/update/typed-text.ts` gains a `change` listener: a picked radio button, checkbox or list choice adds its form (or its group) to a set, and `hasUnsavedPicks()` is true while any of them is still on the page.

`apps/web/src/update/demo-session.ts` is new: one `sessionStorage` key, `tummy-demo-update`, holding `{ noted, screen }`, read defensively (anything could be in storage).

## 5. Build it yourself

1. Find what makes your version unique in the built files. Here: the hashed names of every built file, not just one.
2. Decide what "same" means when the running page grows (lazy loading adds tags): a subset test, not equality.
3. Before a check can reload, ask how it could reload twice. Write down what you reloaded toward, and refuse to do it again for as long as the host's caches may disagree.
4. Write the check as a function that takes everything it touches as arguments (`fetch`, `reload`, the clock, storage, the document). Then a unit test can play every case, loops included, with stand-ins.
5. Hook it to `visibilitychange` and to `pageshow` with `persisted`.
6. Put the same safety rule in front of every reload, and keep the person's place across it.

## 6. How to run and check it

Runs in: Git Bash (or any terminal), from the repo root

```bash
pnpm --filter @tummy/web exec vitest run src/update   # the unit tests
pnpm build:demo                                        # the demo build
pnpm test:e2e:demo                                     # browser tests, including these (CI runs them)
```

On a phone, with the demo added to the home screen:

1. Open it, go to Lessons, then leave it in the background.
2. Publish a new demo and wait about 10 minutes (the CDN's copy).
3. Bring the app back. It should flash once (a reload) and show the new version, still on Lessons.
4. Bring it back again: no more reloads.
5. With a timer running, it must not reload. Stop the timer, leave the app and come back: now it reloads.
6. Pick an answer in Getting started, leave and come back: no reload until Finish.

## 7. How it was checked

- `pnpm lint`, the web typecheck, all web unit tests, `pnpm build`, `pnpm check:size`, `pnpm build:demo`.
- The real build was searched for the demo check's code (`tummy-demo-update`, `fetchLatestBuild`, `DemoScreenWatch`) and does not contain it.
- The three demo browser tests run in CI. Not yet tried on a real phone.

## 8. Words to know

| Word | Meaning |
|---|---|
| Cold start | The app opens from nothing, so the page is loaded again |
| Resume from memory | The phone kept the app's page and just shows it again; no page load happens |
| `visibilitychange` | A browser event that fires when the page is hidden or shown again |
| `pageshow` (`persisted`) | A browser event; `persisted` is true when Safari brought the page back from its back/forward cache |
| `Cache-Control: max-age=600` | A header that lets a browser or CDN reuse its copy of a file for 600 seconds without asking |
| CDN | The network of servers in front of GitHub Pages that keeps copies of the files near the visitor |
| Content hash | A short code made from a file's contents, put in its name, so a changed file gets a new name |
| Back-off | Waiting before trying the same thing again, so a failure cannot repeat in a loop |
| `sessionStorage` | Browser storage that lasts while the tab or app stays open and is cleared when it closes |

Written with AI assistance and reviewed by Devin Ferrell.

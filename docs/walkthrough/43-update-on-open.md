# The installed demo picks up a new version when it is opened

The public demo on GitHub Pages is a folder of plain files with **no service worker** (chapter 09). That was on purpose: a demo should never be stuck on an old copy. But a phone that added the demo to its home screen could still be stuck. This chapter adds a small check so a newly published demo shows up when the app is opened: once, with no reload loop, on the screen the person was on, and never over something they were in the middle of.

**Where this stands.** The check is in the demo build only; the real app keeps its own update check (chapter 07). Two changes reach the real app too, so neither update check reloads over them: an answer picked in a form that is saved with a button and is still open counts as unsaved, and the crying coach or a lesson that is open holds the reload until the person leaves it. One new stored item, demo only: a `sessionStorage` key, listed in `docs/data-map.md` and **waiting for Devin's OK** before merge. No routes or screen text changed.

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

A second review found three more:

| Gap | Why it happened |
|---|---|
| It could reload back into an **older** version | The running version was written down only when the check found it matched the host. A phone that opened old version A from its cache while the host had B reloaded into B, but A was never written down, so a CDN copy still answering A pulled the page back to A |
| A slow answer could reload in the middle of use | The check's request had no time limit, so on a slow connection it could finish long after the app came back, when the person was already tapping. And the safety rule did not know about the crying coach or a lesson, which keep their step only in memory |
| Picking anything held updates, in the real app too | Any picked radio button, checkbox or list choice held updates until its form or group left the screen, even a lesson's quick check that acts at once |

## 2. What was built

| Change | Where |
|---|---|
| The version check: on start, on each return to the front, and when Safari restores the page from its back/forward cache, fetch the page again and compare builds | `apps/web/src/update/demo-version.ts` |
| A build is every `assets/` file the page names (scripts, preloads, styles), plus the `<meta name="tummy-build">` label when both pages have one | `demo-version.ts` (`buildOf`, `sameBuild`) |
| Back-off: at most one reload toward a version per 10 minutes, kept in `sessionStorage` | `demo-version.ts`, `apps/web/src/update/demo-session.ts` |
| The screen is kept across the check's own reload and reopened, once | `demo-session.ts`, `apps/web/src/update/DemoScreenWatch.tsx`, `apps/web/src/update/updates.ts`, `apps/web/src/main.tsx` |
| A screen change is no longer a reload moment in the demo | `updates.ts` |
| Picked answers in an open form that is saved with a button count as unsaved (both apps) | `apps/web/src/update/typed-text.ts`, `updates.ts`, `can-update.ts` (comment) |
| The running version is written down at every check, before the host is asked; a version is matched against the record with the same "subset" test as the check itself | `demo-version.ts` (`note`, `seenRecently`, `buildFromKey`) |
| The check gives up after 5 seconds, and reloads only if nothing was tapped, typed or opened since the app came to the front | `demo-version.ts` (`fetchLatestBuild`, `CHECK_TIMEOUT_MS`), `apps/web/src/update/activity.ts` (new), `updates.ts` |
| The crying coach and a lesson hold a reload (both apps) | `can-update.ts` (`isStepFlow`, `inStepFlow`), `updates.ts` |
| Unit tests: same build, code change, styles-only change, label change, screens opened since load, timer, typed text, offline, failed fetch, not the app, back/forward cache, two shows at once, the loop cases, the kept screen, picked answers | `demo-version.test.ts`, `demo-session.test.ts`, `typed-text.test.ts` |
| Browser tests: exactly one reload on the same screen; a host whose copies disagree gets one reload and no loop; Getting started answers hold the reload back; the crying coach holds it until the person leaves; a slow answer after a tap does not reload; an answer slower than 5 seconds is dropped | `apps/web/e2e-demo/demo.spec.ts` (last six tests) |
| The new stored item | `docs/data-map.md`, "On the phone" |

## 3. Why this way

**What the check can and cannot see.** The check uses `fetch(page, { cache: "no-cache" })`. That makes the **phone** ask the host instead of reusing its own copy. It does **not** get past GitHub Pages' CDN (Fastly), which may answer from its own copy and may ignore the request's no-cache. So after a deploy, the new version can take up to about **10 minutes** (`max-age=600`) to reach a phone. No `?v=` cache-buster is added to the page load: it would leave a different address in the installed app.

**A build is its list of files.** Vite puts a hash of each file's contents in its name (`index-7oTbxDH5.js`, `index-DSkcDUnL.css`), and `index.html` names them. A change to the code renames a script; a change to the styles alone renames only the style sheet. So the check compares every `assets/` file named in the page, and also the build label in `<meta name="tummy-build">` when both pages have one (it says "local" today; PR 91 makes it the commit's short id).

**"Every file the host names is already here", not "the lists are equal".** As the person opens screens, Vite adds `<link>` tags for the code those screens need. So the running page always names more files than its own HTML did. Asking "is every file in the host's page already on this page?" stays true for the same build and turns false for any changed file.

**One reload per version per 10 minutes, and never back.** Each version the check reloads toward, and the version the page is running (at every check, before the host is asked), is written down with the time, for this browser session. A version on the record is compared with the same "every file is already there" test, because a running page names more files than the host's copy of the same version. Notes of the same version are folded into one, so a page used a lot cannot push older versions out of the record (it keeps 8). The check does not reload toward a version it noted in the last 10 minutes. So:

| Case | What happens |
|---|---|
| New version, all copies agree | One reload; the new page finds itself up to date |
| The check sees the new version, the page load gets the old copy | One reload, then no more; it tries once more after 10 minutes, when every copy has refreshed |
| After updating, an old copy answers the check | No reload back: the old version was noted as run, even when the phone first opened it from its own cache |
| A second new version is published | One reload toward it: it is a different version |
| The demo is put back to an older version (chapter 39) | It is reloaded toward after 10 minutes at most |

If the browser blocks `sessionStorage` (some private modes, sandboxed frames), the check does not start at all, because nothing could then stop a loop.

**The person keeps their place.** Right before its own reload, the check saves the screen the person is on (`/lessons`, for example). The next start reads it back once, deletes it, and opens `MemoryRouter` there instead of Home. A saved screen older than one minute is ignored, so it only ever follows the check's own reload.

**Reload only at start and on return to the front.** A screen change fires after the move, so a reload then would throw away the very tap that caused it. In the demo, only a start, a return to the front, or a page restored from Safari's back/forward cache (`pageshow` with `persisted`) can reload.

**Never mid-use.** The check waits at most 5 seconds for the host (`AbortController` with a timer; `AbortSignal.timeout()` is missing on older iPhones), and the time limit covers reading the page too. Then it reloads only if the use count (`activity.ts`: taps, key presses, typing and screen changes, only a number in memory) has not moved since the app came to the front. A newer version found too late is not lost: the next return to the front reloads.

**The same safety rule as the real app, a bit wider.** `canUpdateNow()` (`src/update/can-update.ts`) still says: never while a tummy time is being timed, never during a save, never over typed text. Two more:

- A picked answer that waits to be saved: a radio button, checkbox or list choice the person picked inside a form that has a send button (Getting started, Who is using the app), while that form is on screen. Getting started keeps all four steps in one form until Finish, so an answer picked on step 1 still holds the reload back on step 3. A choice that acts at once (a lesson's quick check, which shows its result) is not unsaved input and no longer holds anything.
- The crying coach (`/baby-crying`) or one lesson (`/lessons/<id>`) is open. Both keep their step only in memory, so a reload would start them again at step 1. The path is the demo's screen on show, or the address bar in the real app. "Update now" is not held by it: the person asked.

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

### Second review round

`demo-version.ts`: write down the running version at every check, not only when it matches.

```ts
// old
const mine = deps.current();
if (mine === null) return;
let theirs: Build | null;
// ... ask the host ...
if (sameBuild(mine, theirs)) {
  target = null;
  note(key); // the host's version, only when it matches
  return;
}
target = recentlyNoted(key) ? null : theirs; // matched by name only
```

```ts
// new
const mine = deps.current();
if (mine === null) return;
note(mine); // before the host is asked, every time
let theirs: Build | null;
// ... ask the host ...
if (sameBuild(mine, theirs)) {
  target = null;
  return;
}
target = seenRecently(theirs) ? null : theirs; // matched with sameBuild()
```

`demo-version.ts`: reload only if nothing was done while the check was out.

```ts
// old
async function atSafeMoment() {
  await check();
  reloadIfSafe();
}
```

```ts
// new
async function atSafeMoment() {
  const since = deps.activity();
  await check();
  reloadIfSafe(since); // returns early if deps.activity() !== since
}
```

`demo-version.ts`: a time limit on the request.

```ts
// old
const response = await fetch(pageUrl, { cache: "no-cache", credentials: "same-origin" });
if (!response.ok) return null;
return buildInHtml(await response.text(), response.url || pageUrl);
```

```ts
// new
const controller = new AbortController();
const timer = setTimeout(() => controller.abort(), timeoutMs); // 5000 by default
// fetch(..., { signal: controller.signal }) and response.text() each race a promise that
// rejects on abort; the timer is cleared in finally
```

`can-update.ts`: one more rule.

```ts
// old
if (state.typedText) return false;
```

```ts
// new
if (state.typedText) return false;
if (state.inStepFlow) return false; // isStepFlow("/baby-crying"), isStepFlow("/lessons/<id>")
```

`typed-text.ts`: which picks count.

```ts
// old
pickedIn.add(target.closest("form") ?? target.closest("fieldset") ?? target);
```

```ts
// new
const form = target.form;
if (form !== null && form.querySelector(SENDS) !== null) pickedIn.add(form);
```

`activity.ts` is new: a counter that `pointerdown`, `keydown` and `input` (captured on the document) and `demoScreenShown()` (a move to another screen) add one to.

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
7. Open Baby crying? Try this and go to step 2, leave and come back: no reload. Go Home, leave and come back: now it reloads.

## 7. How it was checked

- `pnpm lint`, the web typecheck, all web unit tests, `pnpm build`, `pnpm check:size`, `pnpm build:demo`.
- The real build was searched for the demo check's code (`tummy-demo-update`, `fetchLatestBuild`, `DemoScreenWatch`) and does not contain it.
- The six demo browser tests run in CI. Not yet tried on a real phone.
- Second round: each new unit test was run against the old code first and failed there (the cold-open and "more files than the host's copy" cases, the tap-while-out cases, the quick-check and list cases).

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

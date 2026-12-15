# The installed demo picks up a new version when it is opened

The public demo on GitHub Pages is a folder of plain files with **no service worker** (chapter 09). That was on purpose: a demo should never be stuck on an old copy. But a phone that added the demo to its home screen could still be stuck. This chapter adds a small check so a newly published demo shows up when the app is opened.

**Where this stands.** Demo build only. The real app is unchanged: it already has its own update check (chapter 07). No data, routes, stored fields or screen text changed.

## 1. The problem, traced

What happened before this change, the first time an installed demo is opened after a new publish:

| How the app opens | What the phone did | What the person saw |
|---|---|---|
| Cold start (the phone had closed the app) | Asked GitHub Pages for the page. Pages sends `Cache-Control: max-age=600`, so within 10 minutes of the last visit the phone may reuse its copy | Usually the new version; the old one if opened again within 10 minutes |
| Brought back from memory (iPhone home screen apps nearly always; Android when the app is still in the recent apps list) | Nothing. The page that was already in memory just comes back to the front | **The old version**, until the phone happens to close the app, which can take days |

Root cause: once the demo page was loaded, nothing in it ever looked for a newer version. The real app has `updater.ts` for that, but it works through the service worker, which the demo does not have.

## 2. What was built

| Change | Where |
|---|---|
| A version check for the demo: on start and each time the app comes back to the front, fetch the page again past the phone's cache and compare its main script's name with the one running | `apps/web/src/update/demo-version.ts` |
| Start it in the demo build, and let a screen change count as a safe moment | `apps/web/src/update/updates.ts`, `apps/web/src/main.tsx` |
| Unit tests: same build, newer build on start, newer build on return, timer running, typed text, offline, failed fetch, a page that is not the app | `apps/web/src/update/demo-version.test.ts` |
| Browser test: the host pretends once that a newer build was published; coming back to the front reloads the page | `apps/web/e2e-demo/demo.spec.ts` (last test) |
| The demo's notes | `docs/demo.md` |

## 3. Why this way

**The main script's name is the version.** Vite names the entry file `assets/index-<hash>.js`, where the hash comes from the code. A new build with any change gets a new name, and `index.html` points to it. So comparing that one name tells old from new, with no extra file to publish and no build label to keep in step. (The build label in `<meta name="tummy-build">` says "local" in demo builds, so it could not be used.)

**Past the phone's cache.** The check uses `fetch(page, { cache: "no-cache" })`: the phone must ask GitHub Pages whether its copy is still current. The answer also refreshes the phone's cached copy, so the reload that follows gets the new page.

**The same safety rule as the real app.** A reload throws away what is only in memory. The check calls the same `canUpdateNow()` as the real app's updater (`src/update/can-update.ts`): never while a tummy time is being timed, never during a save, never over text someone typed. If it is not safe, it waits for the next safe moment: moving to another screen, or the next return to the front.

**Careful when unsure.** No reload when the phone is offline, when the fetch fails, when the page that comes back has no app script (another host's wrapper page, for example), or when the running page's own script cannot be found.

**One known cost.** Demo screens live in memory (`MemoryRouter`), so a reload opens Home, not the screen the person left. Demo data is in `localStorage` and is kept. This only happens once per published version.

## 4. Each change, old -> new

`apps/web/src/main.tsx`

```ts
// old
if (!__DEMO__) startUpdates();
```

```ts
// new
if (__DEMO__) startDemoUpdates();
else startUpdates();
```

`apps/web/src/update/updates.ts`

```ts
// old
export function screenChanged(): void {
  updater?.screenChanged();
}
```

```ts
// new
export function screenChanged(): void {
  updater?.screenChanged();
  demoCheck?.screenChanged();
}
```

plus a new `startDemoUpdates()` beside `startUpdates()`, which wires `createDemoVersionCheck()` to the real page: the page's scripts, `fetch`, `window.location.reload()`, `navigator.onLine` and `document`.

`apps/web/src/update/demo-version.ts` is new. The heart of it:

```ts
async function check() {
  if (stopped || newer || !deps.isOnline()) return;
  const mine = deps.current();
  if (mine === null) return;
  const theirs = await deps.latest(); // errors are caught: try again next time
  if (theirs !== null && theirs !== mine) newer = true;
}

function atSafeMoment() {
  if (!newer || reloading || stopped) return;
  if (!canUpdateNow(deps.safety())) return; // never under a running timer
  reloading = true;
  deps.reload();
}
```

## 5. Build it yourself

1. Find what makes your version unique in the built files (here, the hashed entry script name).
2. Write the check as a function that takes everything it touches as arguments (`fetch`, `reload`, the document). Then a unit test can play every case with stand-ins, no browser needed.
3. Hook it to `visibilitychange`, which fires when a home screen app comes back to the front, on iPhone and Android.
4. Put the same safety rule in front of every reload.

## 6. How to run and check it

Runs in: Git Bash (or any terminal), from the repo root

```bash
pnpm --filter @tummy/web exec vitest run src/update   # the unit tests
pnpm build:demo                                        # the demo build
pnpm test:e2e:demo                                     # browser tests, including this one (CI runs them)
```

On a phone: open the installed demo, leave it in the background, publish a new demo, then bring the app back. It should reload once into the new version and open on Home. With a timer running it must not reload until the timer is stopped and you move to another screen.

## 7. How it was checked

- `pnpm lint`, the web typecheck, all web unit tests, `pnpm build`, `pnpm check:size`, `pnpm build:demo`.
- The real build was searched for the check's code and does not contain it.
- The new demo browser test runs in CI. Not yet tried on a real phone.

## 8. Words to know

| Word | Meaning |
|---|---|
| Cold start | The app opens from nothing, so the page is loaded again |
| Resume from memory | The phone kept the app's page and just shows it again; no page load happens |
| `visibilitychange` | A browser event that fires when the page is hidden or shown again |
| `Cache-Control: max-age=600` | A header that lets a browser reuse its copy of a file for 600 seconds without asking |
| Content hash | A short code made from a file's contents, put in its name, so a changed file gets a new name |

Written with AI assistance and reviewed by Devin Ferrell.

# Adding the app to the home screen: one tap where the browser allows it

> Update (chapter 80, section 3.8): the card no longer floats above the tab bar. It is a card in Home's page under Your lessons, shown once the first lesson is done. This chapter tells the earlier design.

Devin added TeleTummy to his home screen from the demo and liked it. He asked for the same thing without the hunt: the app offers, the person says yes or no, and a "no" leads to clear steps. He also asked that things size to their content instead of stretching across the screen.

**Where this stands.** Branch for review. Unit tests with axe, lint, types, build and size check pass locally; the demo browser checks run in CI. Not yet tried on a real iPhone or Android phone. One part is held back on purpose: remembering "Not now" across visits needs a new stored key, which is not in `docs/data-map.md` (see step 6).

## 1. What was built

| Change                                                                                                         | Where                                                                                                                                                                    |
| -------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| The rules: which device, already installed or not, inside another app's browser or not, and which card to show | `apps/web/src/install/rules.ts`                                                                                                                                          |
| The moment: a lesson finished or a tummy time timed during this visit (first load, tiny)                       | `apps/web/src/install/moment.ts`, `InstallPromptWhenReady.tsx`                                                                                                           |
| The card on Home, loaded only once the moment comes                                                            | `apps/web/src/install/InstallPrompt.tsx`, `InstallCard.tsx`, `InstallScreens.tsx`                                                                                        |
| The browser's install offer: kept at start (first load), and what the screens use of it (loaded with them)     | `apps/web/src/install/install-prompt.ts`, `install-offer.ts`                                                                                                             |
| Numbered steps with a small picture of each button                                                             | `apps/web/src/install/InstallSteps.tsx`, `InstallIcons.tsx`                                                                                                              |
| The Add to your home screen page, redone with one tab per device                                               | `apps/web/src/pages/AddToHomeScreen.tsx`, `install/InstallGuide.tsx`                                                                                                     |
| One line in `App.tsx` to mount the card's watcher                                                              | `apps/web/src/App.tsx`                                                                                                                                                   |
| Words for the card, the tabs and the steps                                                                     | `apps/web/src/strings/en.ts` (`install` group)                                                                                                                           |
| Styles, in their own block at the end                                                                          | `apps/web/src/styles.css`                                                                                                                                                |
| Tests                                                                                                          | `install/rules.test.ts`, `install/moment.test.ts`, `install/InstallPrompt.test.tsx`, `pages/AddToHomeScreen.test.tsx`, `e2e/offline.spec.ts`, `e2e-demo/install.spec.ts` |

## 2. Why this way

**Two kinds of browser.** Chrome and Edge (Android and computers) send an event, `beforeinstallprompt`, that a page can keep and use later. Calling its `prompt()` opens the browser's own "Install app?" question, so adding the app is one tap. Safari on iPhone and iPad sends nothing: a page there cannot install itself. The only way is by hand from the Share menu. So the card has two forms: an Install button, or the three taps to make. Inside another app's built-in browser on an iPhone (a text or social app), the Share menu has no Add to Home Screen, so the card says to open the page in Safari first. On a computer it says "Add the app to your computer", not "home screen".

**At a sensible moment, not on the first screen.** A card that asks before the person has done anything is noise. The card waits until the person finishes a lesson or times a tummy time (the timer ran, then stopped) during this visit. What is stored from earlier visits does not count, so it never pops up the moment the app opens. It shows only on Home, never on top of a lesson or the timer, and at most once a visit: Not now, Close, Escape, or leaving Home while it shows ends it until the app is opened again.

**Never when already installed.** Opened from the home screen, the page runs in `display-mode: standalone` (and Safari sets `navigator.standalone`). Both are checked, plus the `appinstalled` event while the page is open.

**A "no" leads somewhere.** If the person picks Not now, or says no in the browser's own question, the card turns into "No problem" with a link to the steps page. Close (or Escape) ends it for the rest of the visit.

**Sized to its words.** The card is `width: max-content` with a cap, centered just above the tab bar, not an edge-to-edge banner. The device tabs are a small pill row as wide as their three words. The page is one column of at most 32rem.

**Accessible without stealing focus.** The card is not a modal, so it does not take focus when it appears; a reader on Home is not pulled away. One visually hidden status line, outside the card, says one short line when it appears, so a screen reader hears it once. The card itself is not a live region, so a change inside it (Not now turning it into "No problem") is not read out a second time; focus on the "No problem" heading says that. Escape closes it. When focus was inside the card and the card closes, focus goes to the main area, not to the top of the page. While it shows, the page gets room at its end, and focused controls scroll clear of it (WCAG 2.4.11, focus not hidden).

**Tabs done the standard way.** The WAI-ARIA tabs pattern: one Tab stop for the row, arrow keys (wrapping), Home and End move between tabs, `aria-selected` on the open one, and each panel is named by its tab. The page opens on the person's own device.

**Small first load.** The app's first load has a 150 KB budget. Only a tiny watcher (`moment.ts`) and the listener that keeps the browser's offer are in it. The card, its rules and the page's body load together from one file (`InstallScreens.tsx`) the first time either is needed. The offline copy still holds it.

**Our own pictures.** The step pictures are Phosphor icons (already credited) copied as path data, so nothing loads from outside. Buttons that are only a word on the phone ("Add", "Install") are drawn as that word in a small pill.

## 3. Each step, old -> new

### Step 1: the install offer says what happened

`install()` used to return nothing. The card needs to know whether the person said yes or no.

```ts
// old
export async function install(): Promise<void> {
  ...
  await current.prompt();
  await current.userChoice;
}
// new
export async function install(): Promise<"accepted" | "dismissed" | "unavailable"> {
  const current = offer;
  if (current === null) return "unavailable";
  set(null);
  await current.prompt();
  const choice = await current.userChoice;
  return choice.outcome;
}
```

An `installed` flag is set on `appinstalled`, read with the new `useInstalledNow()` hook.

### Step 2: the rules, as plain functions

`rules.ts` has no React in it, so each rule has a one-line test.

```ts
export function promptKind(f: PromptFacts): PromptKind {
  if (!f.onHome || f.standalone || f.installedNow || f.dismissed || !f.used) return null;
  if (f.canInstall) return "install";
  if (f.iosByHand) return "iphone";
  return null;
}
```

An iPad on iPadOS 13 or later says it is a Mac; one that takes more than one finger is an iPad. Another app's built-in browser on an iPhone leaves "Safari/" out of its user agent and has no Share menu, so it gets no card.

### Step 3: the card

`InstallPrompt.tsx` reads the rules and keeps the card's phase (`offer`, `later`, `closed`). `InstallCard.tsx` draws it and handles Escape, the "No problem" focus and the room at the end of the page. App.tsx gets one line:

```tsx
// old
      <AppRoutes />
    </SessionProvider>
// new
      <AppRoutes />
      <InstallPrompt />
    </SessionProvider>
```

### Step 4: the steps page

```tsx
// old: two headings and two plain lists, iPhone then Android
<h2>{t.iphoneTitle}</h2>
<ol className="steps">...</ol>
<h2>{t.androidTitle}</h2>
<ol className="steps">...</ol>
// new: a tab row and one panel per device, each with pictured steps
<div className="install-tabs" role="tablist" aria-label={t.tabsLabel}>
  <button role="tab" aria-selected={open === p} aria-controls={panelId(p)} ...>
</div>
<div role="tabpanel" aria-labelledby={tabId(p)} hidden={open !== p}>
  <InstallSteps steps={PANEL[p].steps} />
</div>
```

Each step in `en.ts` is now an object: what to do, a short "how to spot it", and a picture.

```ts
// old
"Tap the Share button. It looks like a square with an arrow pointing up.",
// new
{
  icon: "share",
  do: "Tap the Share button.",
  hint: "It is a square with an arrow pointing up. No Share button? Tap the three dots first.",
},
```

The "three dots" hint is for newer iPhones, where Safari can tuck Share into its menu.

### Step 5: tests

- `rules.test.ts`: every rule, with real-shaped made-up user agents.
- `InstallPrompt.test.tsx`: no card on the first screen, even with a lesson from an earlier visit; the card after a lesson finished this visit, and not again that visit; Install calls `prompt()` once; a "no" leads to the steps; Not now, Close and Escape; one status line, said once; the card is an `<aside>` landmark outside `<main>`; never when standalone or after `appinstalled`; timing a tummy time counts, opening the timer does not; the computer wording; the iPhone form; the open-in-Safari form inside another app; none where the browser never offers, with the page still working. Axe on the card.
- `moment.test.ts`: what counts as "done during this visit", and that nothing is stored.
- `AddToHomeScreen.test.tsx`: the old checks kept in the new shape (every step's words, in order, in its own list; axe; no Install button unless offered; linked from Home and Account; the Install button works once; gone after install). New: opens on the person's device, and the keyboard pattern.
- The card loads its own file, so a "no card" check could pass just because the file had not arrived. The tests wait for that file first (`settle()`), and a test that removes the "has used the app" rule was run to prove a first-visit check then fails.
- `e2e-demo/install.spec.ts` (CI): the page at 360, 390 and 430 px, day and night, every tab: one row of tabs narrower than the column, 44 px targets, each picture beside its words, no sideways scroll, axe; the card above the tab bar and not edge to edge; Install, then No problem, then the steps; Escape; the iPhone card. Pictures go into the `screen-tour` artifact as `install-*.png`.

### Step 6: what was not built, and why

"Not now" should be remembered across visits, and "second visit" needs a count of visits. Both need a new `localStorage` key. CLAUDE.md does not allow a stored field that is not in `docs/data-map.md`, and adding one needs Devin's OK. So both live in memory only: "Not now" lasts until the app is opened fresh. A proposed row for the map, if Devin agrees:

| Where                        | What                                                                              | Why                            | Cleared when                                     |
| ---------------------------- | --------------------------------------------------------------------------------- | ------------------------------ | ------------------------------------------------ |
| localStorage `tummy-install` | Only whether "Not now" was picked on the add-to-home-screen card. No date or time | Do not ask again on this phone | Clearing the browser, "Start over on this phone" |

### Step 7: two fixes after the first CI run

**The card touched the tab bar for its first frames.** The card slid up from 1rem (16 px) below where it rests. It rests 6 px above the bar, so for the first frames its bottom edge sat on the bar. The browser test measured once, mid-slide, and saw it 1 to 2 px over. The fix is in the entrance, not in the test's numbers: the card now fades in and grows from its own bottom edge, so that edge never moves.

```css
/* old */
@keyframes install-card-in {
  from {
    opacity: 0;
    transform: translate(-50%, 1rem);
  }
  to {
    opacity: 1;
    transform: translate(-50%, 0);
  }
}
/* new: transform-origin: 50% 100% on .install-card, so scale() keeps the bottom edge still */
@keyframes install-card-in {
  from {
    opacity: 0;
    transform: translateX(-50%) scale(0.96);
  }
  to {
    opacity: 1;
    transform: translateX(-50%) scale(1);
  }
}
```

The demo test keeps its one measure and adds a stronger one: a small script, added before the page loads, checks every frame from the moment the card appears until its entrance is long over, and keeps the most the card ever went past the top of the bar. The test needs that to be 0 or less.

```ts
// old: one measure, after the card is visible
expect(box.y + box.height).toBeLessThanOrEqual(bar.y);
// new: the same, plus every frame of the entrance
expect(box.y + box.height).toBeLessThanOrEqual(bar.y);
expect(await cardOverBar(page)).toBeLessThanOrEqual(0);
```

**The steps page test expected the wrong first tab.** The page opens on the tab for the person's device, read from the browser's user agent (`platformOf` in `rules.ts`). The real-site browser tests run as a Pixel 5 phone (`playwright.config.ts`), which says "Android". A person holding that phone should see the Android steps first, so the page was right and the test was wrong.

```ts
// old
await expect(page.getByRole("tab", { selected: true })).toHaveText("Computer");
await expect(steps).toHaveCount(2);
// new: Android first (3 steps), then the Computer tab still checked by a tap (2 steps)
await expect(page.getByRole("tab", { selected: true })).toHaveText("Android");
await expect(steps).toHaveCount(3);
await page.getByRole("tab", { name: "Computer" }).click();
await expect(steps).toHaveCount(2);
```

### Step 8: an independent review's fixes

**1. The card came back within a second of every visit.** It read "has used the app" from what is stored on the phone (lessons done on any visit), so on the second visit the card showed as soon as Home drew. Devin asked for a sensible moment. The root cause was the rule's input, so the input changed: only something done during this visit counts, kept in memory.

```ts
// old (rules.ts): stored facts, true from the first paint of a later visit
export function hasUsedTheApp(plan: PlanFacts, openedTimer: boolean): boolean {
  return plan.answeredGettingStarted || plan.lessonsDone > 0 || openedTimer;
}
// new (moment.ts): only a change during this visit
export function watchForMoment(onMoment: () => void): () => void {
  const atStart = new Set(planStore.get().done);
  let timing = timer.isRunning();
  const stopPlan = planStore.subscribe(() => {
    if (planStore.get().done.some((id) => !atStart.has(id))) onMoment();
  });
  const stopTimer = timer.subscribe(() => {
    if (timing && !timer.isRunning()) onMoment();
    timing = timer.isRunning();
  });
  // ...returns a function that stops both
}
```

At most once a visit: once the card has shown, leaving Home ends it like Not now does.

```ts
// old: only the "No problem" card closed when the person left Home
useEffect(() => {
  if (!onHome && phase === "later") setPhase("closed");
}, [onHome, phase]);
// new: any card that has shown
useEffect(() => {
  if (onHome || !wasShown.current || phase === "closed") return;
  promptMemory.dismiss();
  setPhase("closed");
}, [onHome, phase]);
```

**2. The first-load budget.** The card was mounted from `App.tsx` with its rules and its words in the first load. Now `App.tsx` mounts a small watcher, and the card loads only once the moment comes. The listener for the browser's offer stays in the first load (the event can come early); the hooks the screens use moved to `install-offer.ts`, which loads with them.

```tsx
// old (App.tsx)
import { InstallPrompt } from "./install/InstallPrompt";
<InstallPrompt />;
// new (App.tsx)
import { InstallPromptWhenReady } from "./install/InstallPromptWhenReady";
<InstallPromptWhenReady />;
// new (InstallPromptWhenReady.tsx)
const InstallPrompt = lazy(() =>
  import("./InstallScreens").then((m) => ({ default: m.InstallPrompt })),
);
```

The card and the steps page share one lazy file on purpose. The build groups shared code by which files use it. Two small install files that used the word list and buttons but not the page frame made it cut that shared code into extra pieces, and the extra pieces cost more on first load than the whole install file. One file that also draws the page frame keeps the pieces as they were.

**3. Read out twice.** The whole card sat inside `role="status"`, so every change inside it was read out, and "No problem" was heard twice (the status region, then the focused heading). Now one hidden line outside the card speaks, once.

```tsx
// old
<div className="install-slot" role="status">{card}</div>
// new
<p className="visually-hidden" role="status" data-install-status="">{said}</p>
<div className="install-slot">{card}</div>
```

**4. Small fixes.** On a computer the card says "Add the app to your computer". Inside another app's browser on an iPhone it shows how to open the page in Safari (Safari shown inside an app looks the same as Safari to a page, so the steps page's iPhone tab also has a line for it). The page's comment no longer says where it is linked from.

Each fix has a test that failed on the old code first.

**5. One pixel past the screen edge, found by CI.** The demo layout check measures every box on the page and found one 1 px past the left edge: the new hidden status line. `.visually-hidden` has `margin: -1px`, and this line sits at the very left of the page, so its 1 px box started at -1 px. The fix keeps the shared rule as it is and gives this one line no margin.

```css
/* old: only .visually-hidden (margin: -1px) */
/* new, in the install block */
.install-status {
  margin: 0;
}
```

**6. Content outside a landmark, found by CI.** Axe's "region" rule asks that all content sit inside a landmark (main, nav, aside and so on). The card sits outside `<main>` (it floats above the tab bar), and the old `role="status"` wrapper had kept axe quiet about that. With the wrapper gone, the card itself is now an `<aside>`, a "complementary" landmark named by its title: a tip beside the page, which a screen reader user can also find in the list of landmarks.

```tsx
// old
<div ref={cardRef} className="install-card" role="group" aria-labelledby={titleId}>
// new
<aside ref={cardRef} className="install-card" aria-labelledby={titleId}>
```

### Step 9: a second review: room under the budget, the Google app, an early offer

**1. The first load was over the budget after merging main.** The second review measured 149.8 KB of the 150 KB budget, and after merging main (Home order, quiet notices) it was 150.04 KB (153,637 bytes): over. About 0.9 KB of this pull request's 1 KB growth was not new code. Step 8's "one shared lazy file keeps the pieces as they were" was only half true.

Root cause: Vite 8 bundles with Rolldown, which puts each module in a file by the set of entry points that reach it (the app's entry plus each screen loaded later). It does not fold code the entry already loads back into the entry's file, so the first load was already about fourteen files. The install file is a new later screen that uses buttons, links and the word catalog but not the `Alert` box or `api.ts`. So `Alert` was cut out of `Button`'s file, and `api.ts` out of the shared package's file, each into a new first-load file. Found by building with source maps and listing which modules each file holds, before and after.

The fix is at that root, not a list of file names: one group with Rolldown's own `$initial` tag puts every module the entry reaches into the entry's file (ADR 0022). Later screens keep their own files.

```ts
// old (apps/web/vite.config.ts)
...(demo ? { build: { outDir: "dist-demo" } } : {}),
// new
build: {
  ...(demo ? { outDir: "dist-demo" } : {}),
  rolldownOptions: {
    output: { codeSplitting: { groups: [{ name: "index", tags: ["$initial"] }] } },
  },
},
```

| First load (gzipped), merged with main | Files | Size                            |
| -------------------------------------- | ----- | ------------------------------- |
| Before (Rolldown's own cuts)           | 14    | 150.04 KB (153,637 bytes), over |
| After (one entry file)                 | 1     | 143.86 KB (147,309 bytes)       |

One small function moves into the first load: `isSafetyBasics` (about 0.5 KB before gzip), because the shared package's index file re-exports it and that file is on the first-load chain. Everything else loaded later stays later.

**2. The Google app on an iPhone got the Safari steps.** The Google app keeps "Safari/" in its user agent and adds "GSA/", so the rules took it for a browser that can add the page from the Share menu. Its menu cannot. Now it counts as another app's browser and gets the "open in Safari" card.

```ts
// old (rules.ts)
export function canAddByHandOnIos(nav: NavigatorLike): boolean {
  return isIos(nav) && nav.userAgent.includes("Safari/");
}
export function isIosInApp(nav: NavigatorLike): boolean {
  return isIos(nav) && !nav.userAgent.includes("Safari/");
}
// new
export function isIosInApp(nav: NavigatorLike): boolean {
  if (!isIos(nav)) return false;
  return !nav.userAgent.includes("Safari/") || /\bGSA\//.test(nav.userAgent);
}
export function canAddByHandOnIos(nav: NavigatorLike): boolean {
  return isIos(nav) && !isIosInApp(nav);
}
```

Chrome for iOS ("CriOS") keeps the Share steps on purpose. The review suggested sending it to Safari too, but Chrome for iOS has had Add to Home Screen in its Share menu since 2023 (iOS 16.4 and later), and it has no "Open in Safari" menu item, so the Safari card would leave a Chrome user stuck. A test pins both.

**3. An early install offer could be missed in the demo.** `listenForInstall()` ran after the demo's `await` for its pretend API, and Chrome sends its offer once. Now it is the first thing `start()` does, in every build.

```tsx
// old (main.tsx)
async function start() {
  ...
  if (__DEMO__) { const { installDemoServer } = await import("./demo/demo-server"); ... }
  createRoot(root).render(...);
  if (!__DEMO__) startUpdates();
  listenForInstall();
// new
async function start() {
  listenForInstall();
  ...
```

`src/main.test.tsx` replaces what `main.tsx` starts with stand-ins and checks that listening comes first, before the app draws. On the old order it fails (drawing came first).

## 4. Build it yourself

1. Read MDN's "Making PWAs installable" and "Trigger installation from your PWA" pages, and the WAI-ARIA Authoring Practices "Tabs" pattern.
2. In `main.tsx`, listen for `beforeinstallprompt` early, call `preventDefault()`, and keep the event.
3. Write the rules as pure functions and test them before any screen.
4. Build the card with two buttons. Install calls the kept event's `prompt()`, then reads `userChoice`.
5. Add the tabs with `role="tablist"`, `role="tab"`, `role="tabpanel"`, a roving `tabIndex`, and arrow key handling on each tab.

## 5. Run it

```bash
pnpm install --frozen-lockfile && pnpm build:shared
cd apps/web && npx vitest run src/install src/pages/AddToHomeScreen.test.tsx src/main.test.tsx
cd ../.. && pnpm lint && pnpm --filter @tummy/web typecheck && pnpm build:demo
cd apps/web && pnpm build && cd ../.. && pnpm check:size   # first-load size, one file
pnpm test:e2e:demo   # needs a Playwright Chromium; CI runs it
```

To see the card in Chrome: open the app, finish a lesson (or time a tummy time), go to Home. Chrome must have offered to install (the real build has a service worker; the demo build does not, so Chrome may not offer there). On an iPhone, the card shows the three taps instead.

Written with AI assistance and reviewed by Devin Ferrell.

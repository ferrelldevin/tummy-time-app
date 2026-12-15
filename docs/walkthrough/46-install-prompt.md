# Adding the app to the home screen: one tap where the browser allows it

Devin added TeleTummy to his home screen from the demo and liked it. He asked for the same thing without the hunt: the app offers, the person says yes or no, and a "no" leads to clear steps. He also asked that things size to their content instead of stretching across the screen.

**Where this stands.** Branch for review. Unit tests with axe, lint, types, build and size check pass locally; the demo browser checks run in CI. Not yet tried on a real iPhone or Android phone. One part is held back on purpose: remembering "Not now" across visits needs a new stored key, which is not in `docs/data-map.md` (see step 6).

## 1. What was built

| Change | Where |
|---|---|
| The rules: which device, already installed or not, "has used the app a little", and which card to show | `apps/web/src/install/rules.ts` |
| The card on Home: decides when to show, and loads its drawing only then | `apps/web/src/install/InstallPrompt.tsx`, `InstallCard.tsx` |
| The browser's install offer now also says what the person chose, and whether the app was installed | `apps/web/src/install/install-prompt.ts` |
| Numbered steps with a small picture of each button | `apps/web/src/install/InstallSteps.tsx`, `InstallIcons.tsx` |
| The Add to your home screen page, redone with one tab per device | `apps/web/src/pages/AddToHomeScreen.tsx`, `install/InstallGuide.tsx` |
| One line in `App.tsx` to mount the card | `apps/web/src/App.tsx` |
| Words for the card, the tabs and the steps | `apps/web/src/strings/en.ts` (`install` group) |
| Styles, in their own block at the end | `apps/web/src/styles.css` |
| Tests | `install/rules.test.ts`, `install/InstallPrompt.test.tsx`, `pages/AddToHomeScreen.test.tsx`, `e2e/offline.spec.ts`, `e2e-demo/install.spec.ts` |

## 2. Why this way

**Two kinds of browser.** Chrome and Edge (Android and computers) send an event, `beforeinstallprompt`, that a page can keep and use later. Calling its `prompt()` opens the browser's own "Install app?" question, so adding the app is one tap. Safari on iPhone and iPad sends nothing: a page there cannot install itself. The only way is by hand from the Share menu. So the card has two forms: an Install button, or the three taps to make.

**Not on the first screen.** A card that asks before the person has seen anything is noise. The card waits until the person has answered Getting started, finished a lesson, or opened the tummy time timer. It shows only on Home, never on top of a lesson or the timer.

**Never when already installed.** Opened from the home screen, the page runs in `display-mode: standalone` (and Safari sets `navigator.standalone`). Both are checked, plus the `appinstalled` event while the page is open.

**A "no" leads somewhere.** If the person picks Not now, or says no in the browser's own question, the card turns into "No problem" with a link to the steps page. Close (or Escape) ends it for the rest of the visit.

**Sized to its words.** The card is `width: max-content` with a cap, centered just above the tab bar, not an edge-to-edge banner. The device tabs are a small pill row as wide as their three words. The page is one column of at most 32rem.

**Accessible without stealing focus.** The card is not a modal, so it does not take focus when it appears; a reader on Home is not pulled away. It sits in a polite status region, so a screen reader hears it once. Escape closes it. When focus was inside the card and the card closes, focus goes to the main area, not to the top of the page. While it shows, the page gets room at its end, and focused controls scroll clear of it (WCAG 2.4.11, focus not hidden).

**Tabs done the standard way.** The WAI-ARIA tabs pattern: one Tab stop for the row, arrow keys (wrapping), Home and End move between tabs, `aria-selected` on the open one, and each panel is named by its tab. The page opens on the person's own device.

**Small first load.** The app's first load has a 150 KB budget. The card's drawing (`InstallCard.tsx`) and the page's body (`InstallGuide.tsx`) load as their own files the first time they are needed. The offline copy still holds both.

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
- `InstallPrompt.test.tsx`: no card on a first visit; the card after a lesson; Install calls `prompt()` once; a "no" leads to the steps; Not now, Close and Escape; never when standalone or after `appinstalled`; the timer counts; the iPhone form; none in another app's browser; none where the browser never offers, with the page still working. Axe on the card.
- `AddToHomeScreen.test.tsx`: the old checks kept in the new shape (every step's words, in order, in its own list; axe; no Install button unless offered; linked from Home and Account; the Install button works once; gone after install). New: opens on the person's device, and the keyboard pattern.
- The card loads its own file, so a "no card" check could pass just because the file had not arrived. The tests wait for that file first (`settle()`), and a test that removes the "has used the app" rule was run to prove a first-visit check then fails.
- `e2e-demo/install.spec.ts` (CI): the page at 360, 390 and 430 px, day and night, every tab: one row of tabs narrower than the column, 44 px targets, each picture beside its words, no sideways scroll, axe; the card above the tab bar and not edge to edge; Install, then No problem, then the steps; Escape; the iPhone card. Pictures go into the `screen-tour` artifact as `install-*.png`.

### Step 6: what was not built, and why

"Not now" should be remembered across visits, and "second visit" needs a count of visits. Both need a new `localStorage` key. CLAUDE.md does not allow a stored field that is not in `docs/data-map.md`, and adding one needs Devin's OK. So both live in memory only: "Not now" lasts until the app is opened fresh. A proposed row for the map, if Devin agrees:

| Where | What | Why | Cleared when |
|---|---|---|---|
| localStorage `tummy-install` | Only whether "Not now" was picked on the add-to-home-screen card. No date or time | Do not ask again on this phone | Clearing the browser, "Start over on this phone" |

### Step 7: two fixes after the first CI run

**The card touched the tab bar for its first frames.** The card slid up from 1rem (16 px) below where it rests. It rests 6 px above the bar, so for the first frames its bottom edge sat on the bar. The browser test measured once, mid-slide, and saw it 1 to 2 px over. The fix is in the entrance, not in the test's numbers: the card now fades in and grows from its own bottom edge, so that edge never moves.

```css
/* old */
@keyframes install-card-in {
  from { opacity: 0; transform: translate(-50%, 1rem); }
  to   { opacity: 1; transform: translate(-50%, 0); }
}
/* new: transform-origin: 50% 100% on .install-card, so scale() keeps the bottom edge still */
@keyframes install-card-in {
  from { opacity: 0; transform: translateX(-50%) scale(0.96); }
  to   { opacity: 1; transform: translateX(-50%) scale(1); }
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

## 4. Build it yourself

1. Read MDN's "Making PWAs installable" and "Trigger installation from your PWA" pages, and the WAI-ARIA Authoring Practices "Tabs" pattern.
2. In `main.tsx`, listen for `beforeinstallprompt` early, call `preventDefault()`, and keep the event.
3. Write the rules as pure functions and test them before any screen.
4. Build the card with two buttons. Install calls the kept event's `prompt()`, then reads `userChoice`.
5. Add the tabs with `role="tablist"`, `role="tab"`, `role="tabpanel"`, a roving `tabIndex`, and arrow key handling on each tab.

## 5. Run it

```bash
pnpm install --frozen-lockfile && pnpm build:shared
cd apps/web && npx vitest run src/install src/pages/AddToHomeScreen.test.tsx
cd ../.. && pnpm lint && pnpm --filter @tummy/web typecheck && pnpm build:demo
pnpm test:e2e:demo   # needs a Playwright Chromium; CI runs it
```

To see the card in Chrome: open the app, finish a lesson, go to Home. Chrome must have offered to install (the real build has a service worker; the demo build does not, so Chrome may not offer there). On an iPhone, the card shows the three taps instead.

Written with AI assistance and reviewed by Devin Ferrell.

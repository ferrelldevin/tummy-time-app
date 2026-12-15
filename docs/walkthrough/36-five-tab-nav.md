# The five-tab bottom bar, and a check that measures it

The bottom bar now has the design studio's five tabs, with the timer in the middle: Home, Lessons, Timer, Log, When to call. Every tab looks the same, and "When to call" is marked by a small red chip around its phone instead of a wide red pill. A new browser check measures the bar on every main screen at five phone widths, so a bar that is off balance fails CI instead of reaching a demo.

**Where this stands.** Looks, one new tab and tests. No data, stored fields or server code changed. The one new word ("Timer") is in the string catalog.

## 1. What was built

| Change | Where |
|---|---|
| A fifth tab, Timer, in the middle; it opens `/start-tummy-time` (the timer, which works signed out too) | `apps/web/src/components/BottomBar.tsx`, `strings/en.ts` (`nav.timer`) |
| Phosphor's "timer" icon, regular and filled | `apps/web/src/components/Icon.tsx` |
| Every tab is an icon over a muted word; each is as wide as its word; one row from 360 px up | `apps/web/src/styles.css` (bottom bar section) |
| "When to call": same word and pill as the others, its phone in a small red chip | `BottomBar.tsx`, `styles.css` |
| At large page text the tabs wrap into rows and drop their icons, decided by the bar's own width (a container query) | `styles.css` (after the short-screen strip) |
| Unit tests: the words, the order, the timer icon, which tab is current, the chip's CSS and colors | `src/components/BottomBar.tabs.test.tsx`, `src/App.test.tsx` |
| Browser check of the bar's layout on every main screen, at 320, 360, 390, 393 and 430 px wide, and at 200% text | `apps/web/e2e-demo/nav.spec.ts`; Timer added to the 200% loop in `e2e-demo/demo.spec.ts` |

## 2. Why this way

### The root cause

The studio's bar has five tabs (Home, Learn, Timer, Log, Family) with the timer in the middle. The earlier restyle (PR 87) kept the app's old four tabs and painted the studio's look over them. It also kept "When to call" as a wide red pill, flush right. On a phone that pill was the widest and loudest thing in the bar, so the bar looked lopsided.

Nothing caught it, because nothing compared the bar with the studio, and nothing measured it on a phone: the tests checked the words and links, and the 200% text check only asked whether the page scrolled sideways. So the fix has two halves: make the bar the studio's, and add a check that reads the boxes the browser draws.

### Why "Lessons" and "When to call" instead of "Learn" and "Family"

- "Lessons" is the word the whole app already uses for that screen.
- The build plan (Block 3, step 4) says "When to call" must be one tap from every screen. The studio's fifth tab, Family, would push it out of the bar. Family settings stay on the Account screen, linked from the header once you are signed in.

### Why each tab is as wide as its word

At 16 px (the smallest text size the app allows) the five words measure about 44, 60, 43, 28 and 96 px. Five equal columns on a 360 px phone are 64 px each, too narrow for "When to call" on one line. So each tab starts at its word's width (`flex: 1 1 auto`), and the room left over is shared out evenly. With the padding, all five fit on one line from about 355 px wide up. On the 320 px phone, only "When to call" wraps, to "When / to call" (`text-wrap: balance`).

`overflow-wrap: anywhere` was changed to `break-word`. With `anywhere`, the browser was allowed to break "Lessons" into "Less / ons" to make a tab narrower. `break-word` only breaks a word that cannot fit at all.

The current tab no longer gets heavier words. Bold words are wider, so the bar shifted a little each time you changed screens. The tinted pill and the filled icon still mark the tab you are on without color alone (WCAG 1.4.1).

### Why a small red chip

The urgent red still means "When to call" and nothing else, but on a 32 by 24 px chip around the phone, not on the whole tab. Red words would fail: the night red on the night bar is only 3.33 to 1, under the 4.5 to 1 text needs. A shape needs 3 to 1 (WCAG 1.4.11), and the chip meets it on the bar in both themes. On the tinted "current" pill at night it would be 2.84 to 1, so the chip has a thin ring in the bar's own color, and the red always sits next to that.

### Why a container query for large text

A media query's `rem` is the browser's own text size. When the page itself doubles its text (as the "200% text" check does), a media query cannot see it. A container query on the bar can: `container: bottom-bar / inline-size` makes the bar a container, and in `@container bottom-bar (max-width: 18rem)` the `rem` is the page's text size. When the bar is narrower than 18 of those, the words no longer fit in one row, so the tabs wrap into rows and the icons go, to keep height for the screen above. The minimum height there is 45 px, not a rem value, so a tab stays a 44 px target without doubling.

## 3. The steps, in order, old -> new

**1. A word for the new tab** (`apps/web/src/strings/en.ts`)

Old:
```ts
    lessons: "Lessons",
    log: "Log",
```
New:
```ts
    lessons: "Lessons",
    // The middle tab opens the tummy time timer, as in the design studio's bar.
    timer: "Timer",
    log: "Log",
```

**2. The timer icon** (`apps/web/src/components/Icon.tsx`): one new entry, `timer`, with Phosphor 2.1.1's regular and fill paths copied as the other icons are. The license notice at the top of the file already covers it.

**3. Five tabs** (`apps/web/src/components/BottomBar.tsx`)

Old:
```tsx
  { to: "/log", label: en.nav.log, end: false, className: "bar-item", icon: "log" },
  {
    to: "/when-to-call",
    label: en.nav.whenToCall,
    end: false,
    className: "bar-item bar-item--call",
    icon: "phone",
  },
```
(The class name now comes from `urgent`, so the list no longer repeats `"bar-item"` on every line.)
New:
```tsx
  // The timer sits in the middle, as in the design studio's bar.
  { to: "/start-tummy-time", label: en.nav.timer, end: false, icon: "timer" },
  { to: "/log", label: en.nav.log, end: false, icon: "log" },
  { to: "/when-to-call", label: en.nav.whenToCall, end: false, icon: "phone", urgent: true },
```
And each icon now sits in a box, so the chip has something to color:

Old:
```tsx
<Icon name={item.icon} filled={isActive} />
```
New:
```tsx
<span className="bar-item__icon">
  <Icon name={item.icon} size={item.urgent ? 18 : 24} filled={isActive} />
</span>
```
`end: false` on the Timer tab means it stays marked as current on any address under `/start-tummy-time`.

**4. One row of content-width tabs** (`apps/web/src/styles.css`)

Old:
```css
.bottom-bar ul { flex-wrap: wrap; }
.bottom-bar li { flex: 1 1 4rem; min-width: 0; }
.bar-item { overflow-wrap: anywhere; padding: var(--space-1); width: 100%; }
.bar-item[aria-current="page"] { ...; font-weight: 800; }
```
New:
```css
.bottom-bar { container: bottom-bar / inline-size; ... }
.bottom-bar ul { flex-wrap: nowrap; }
.bottom-bar li { display: flex; flex: 1 1 auto; }
.bar-item { flex: 1 1 auto; overflow-wrap: break-word; padding: var(--space-2) var(--space-1); }
.bar-item__label { text-wrap: balance; }
.bar-item__icon { display: grid; place-items: center; height: 24px; }
```
`display: flex` on each `li` lets the link stretch to the row's height, so all five tabs are the same height even when "When to call" wraps.

**5. The chip instead of the red pill**

Old:
```css
.bar-item--call,
.bar-item--call[aria-current="page"] {
  background: var(--color-urgent);
  color: var(--color-on-urgent);
}
```
New:
```css
.bar-item--call .bar-item__icon {
  width: 32px;
  border-radius: var(--radius-pill);
  background: var(--color-urgent);
  color: var(--color-on-urgent);
  box-shadow: 0 0 0 2px var(--color-surface);
}
```

**6. Large page text**: the new `@container bottom-bar (max-width: 18rem)` block (wrap into rows, 45 px minimum, icons hidden; step 10 below says how the current tab is marked there). The short-screen strip now hides `.bar-item__icon` instead of the bare `svg`, so the empty red chip does not stay behind.

**7. Tests.** The App test that listed the four tabs now lists five, in order, with their addresses, just as strictly. The new unit test file checks the words, the timer icon, which tab is current on six addresses (two of them screens under a tab: a lesson and Add to log), and the CSS and colors of the chip. The browser check is below.

**8. Review fixes: the chip stays where the other icons go.** An independent review found that the short-screen strip (a phone on its side) and the large-text rule hid every icon, the red chip too, so nothing marked "When to call" as urgent there. The root cause: both rules hid `.bar-item__icon` for every tab, and the chip is that same box. The fix keeps hiding the other icons and brings the chip back with its own, more specific rule, beside the word so it adds no height.

Old (in both `@media (max-height: 30rem)` and `@container bottom-bar (max-width: 18rem)`):
```css
.bar-item__icon {
  display: none;
}
```
New (strip; the strip's tabs are already a row):
```css
.bar-item__icon {
  display: none;
}
.bar-item--call .bar-item__icon {
  display: grid;
  flex: none;
}
```
New (large text; "When to call" turns into a row, chip then word):
```css
.bar-item__icon {
  display: none;
}
.bar-item--call {
  flex-direction: row;
  gap: var(--space-1);
}
.bar-item--call .bar-item__icon {
  display: grid;
  flex: none;
}
```
`.bar-item--call .bar-item__icon` has two classes, `.bar-item__icon` one, so the chip's rule wins wherever both apply. `flex: none` keeps the chip 32 px wide when the row is tight.

**9. Review fixes: Windows contrast themes.** The current tab got a 2 px border there and the others none, so the current tab grew 4 px and its neighbours moved.

Old:
```css
.bar-item[aria-current="page"] {
  border: 2px solid Highlight;
}
```
New:
```css
.bar-item {
  border: 2px solid Canvas;
  padding-inline: calc(var(--space-1) - 2px);
}
.bar-item[aria-current="page"] {
  border: 2px solid Highlight;
}
```
Every tab has the same 2 px border, in the page's own color, and the current tab's is the same width in the highlight color, so only the color changes when you move. The side padding gives back the 2 px on each side, so the five words still fit in one row at 360 px.

**10. A ring, not heavier words, where the icons are hidden.** With its icon gone, the current tab at large text was marked by heavier words. The new browser check caught what that costs: bold "Lessons" is a few px wider, so at 430 px and 200% text the first row overflowed on the Lessons screen only, and the bar grew from 169 to 187 px there. The short-screen strip had the opposite gap: it hid the icons but added nothing, so the tinted pill (a color) alone marked the current tab. Both now use a ring inside the tab, which takes no room.

Old (large text only):
```css
.bar-item[aria-current="page"] {
  font-weight: 800;
}
```
New (large text and the strip):
```css
.bar-item[aria-current="page"] {
  box-shadow: inset 0 0 0 2px var(--color-primary);
}
```
The ring is 6.1:1 on the bar and 5.0:1 on the tinted pill by day, 8.1:1 and 6.9:1 at night (non-text needs 3:1). The browser check now also fails if the bar's height differs between screens.

**11. Review fixes: tests that can fail.** The 200% check only printed the bar's height; it now also fails if the bar takes more than a third of the screen's height. The current-tab test lost an address that is not a real screen (`/start-tummy-time/anything`) and gained Log and Add to log. New unit tests read the CSS for the chip in both modes and the border in contrast themes, and each fails if its rule is taken out (tried by removing the rule). The build plan's Block 3 step 4 now names the five tabs.

## 4. How the new check works

`apps/web/e2e-demo/nav.spec.ts` runs in the demo build in CI, in all three phone projects (320, 393 and 430 px wide). One test also sets the window to 360 x 780, 390 x 844 and 430 x 932 itself, in the android project only, so the same pages are not walked three times.

On each main screen (Home, Lessons, Timer, Log, When to call) it opens the screen from the bar, waits for the app's font (so it measures Nunito, not the fallback), and reads every link's box with `getBoundingClientRect()`. Then it asks:

| Question | How |
|---|---|
| Five tabs, in order, timer third? | The links' words and addresses |
| One row? | Every link's top is within 1 px of the first |
| Same height? | Every link's height is within 1 px of the first |
| Each word on one line? | The label's height divided by its line height, rounded, is 1 (2 allowed for "When to call" under 360 px) |
| Nothing overlaps? | No two link boxes share any area |
| Inside the pill and the screen? | Each link inside the `ul`; the `ul` inside the window; nothing scrolls sideways |
| Above the safe area? | The pill ends above the bar's own bottom padding, which holds the safe-area inset |
| Finger-sized? | Every link at least 44 by 44 px |
| The right tab marked? | Only the screen's own tab has `aria-current="page"`. Signed out, Log sends you on to Welcome (`/welcome`), where no tab is marked; the first CI run caught the check expecting Log there |

A third test doubles the page text and checks that the bar, now in rows, still has no overlap, nothing off screen and 44 px targets, that the red chip shows beside "When to call", and that the bar takes no more than a third of the screen's height. It prints the bar's height on each screen to the CI log, for review.

A fourth test turns the phone on its side (568 x 320 and 851 x 393). The bar becomes a slim strip there; the test checks one row, 44 px targets, no overlap, and that the red chip shows beside its word while the other icons are hidden.

At 360, 390 and 430 px the test also prints how many px the row has to spare: it lets every tab take its natural one-line width for a moment, reads the pill's inside width less the gaps and the tabs, then puts the tabs back. It fails if that is below 0.

## 5. Build it yourself, and run it

Runs in: a terminal (Git Bash, macOS or Linux), at the repo root

```bash
pnpm install --frozen-lockfile
pnpm build:shared
cd apps/web && npx vitest run src/components/BottomBar.tabs.test.tsx src/App.test.tsx
cd ../.. && pnpm lint && pnpm --filter @tummy/web typecheck && pnpm build:demo
```

The browser check needs Playwright's Chromium (CI has it):

Runs in: a terminal, at the repo root

```bash
pnpm build:shared
cd apps/web && npx playwright test -c playwright.demo.config.ts nav.spec.ts
```

To look yourself: `pnpm --filter @tummy/web dev`, open the app in the browser's phone view at 360 px wide, and tap through the five tabs. The tab you are on gets the tinted pill and the filled icon; "When to call" keeps its red chip. Turn the phone view to 320 px: only "When to call" wraps.

## Credits

Icons: Phosphor Icons 2.1.1, MIT License, Copyright (c) 2023 Phosphor Icons. See `CREDITS.md`.

Written with AI assistance. Waiting for review by Devin Ferrell.

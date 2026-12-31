# Screen round: a time's own screen, a smaller next lesson card, 48 px taps, the Android shortcut, and a walk of every screen

Home, the Timer and the baby screens had been redone. This round brings the rest of the app up to them: three fixes Devin asked for, the store check's two items, then a walk of every other screen at 360 px wide, day and night, fixing what needed no choice from him.

**Where this stands.** Draft pull request on top of PR 165. Checked with the web unit tests, types, lint, formatting, the demo screen tour and slim-buttons walk in CI, two independent reviews, and a real-Chrome walk of 29 screens on the preview. Not tried on a real phone.

## 1. What was built

| Item | Where |
|---|---|
| A time's own screen: its facts in one card, a row each | `apps/web/src/styles.css` (`.entry-detail`) |
| Home: a card that asks something keeps the normal gap above the next lesson | `styles.css` (`[data-studio="hero"]`) |
| Your next lesson: small photo beside the words | `pages/home/NextLessonCard.tsx`, `styles.css` (`.next-card__top`, `__body`, `__foot`) |
| Tap targets 48 px, buttons still drawn 40 px | `design/tokens.css` (`--target-min`, `--button-stack-gap`) |
| "Start tummy time" on a long press of the Android icon; the 1024 px store icon | `public/manifest.webmanifest`, `public/icons/shortcut-timer*`, `store-assets/`, `scripts/render-icons.mjs` |
| Rows that open a screen read as rows | `components/RowArrow.tsx`, `pages/log/LogPage.tsx`, `pages/log/RecentLog.tsx`, `pages/caregivers/WhoIsLogging.tsx`, `pages/account/Account.tsx` |
| Small fixes from the walk | `styles.css` (demo codes, install pictures, offline note) |

## 2. Why this way

**48 px, not 44.** WCAG asks for 44 (and 24 at the least); Google's store check asks for 48 dp. Only the token changes: the button is still drawn at 40 px and its invisible tap layer grows from 2.5 to 4 px above and below, so nothing looks bigger.

**Wrapped buttons need 8 px between rows.** Two layers of 4 px each meet if two rows of buttons sit closer than 8 px. The first review found two groups at 6 px. The fix is a token for that gap, worked out from the other two, so it moves with them: `--button-stack-gap: calc(var(--target-min) - var(--control-height))`.

**A row, not a link.** Devin said a sign-in that "just looks like a link" reads wrong. The log, Who is logging and Your account had underlined links standing for whole rows. They now look like the lesson rows: words in the text color, an arrow at the end, and a press anywhere on the row opens it.

**The shortcut is real-app only.** The demo is one page on a static host, with no page at `/start-tummy-time`, so the demo build removes the shortcut.

## 3. The steps, in order

### 3.1 The tap target

Old (`design/tokens.css`):

```css
--target-min: 2.8125rem;
```

New:

```css
--target-min: 3rem;
--button-stack-gap: calc(var(--target-min) - var(--control-height));
```

And every group whose buttons can wrap keeps that gap between rows. Old (`styles.css`, `.install-card__actions` and `.baby-row__actions`):

```css
gap: var(--space-2);
```

New:

```css
gap: var(--button-stack-gap) var(--space-2);
```

The demo e2e checks (`e2e-demo/tour.spec.ts`, `slim-buttons.spec.ts`) went from 44 to 47.5 px (half a pixel for a box on a fractional position).

### 3.2 The next lesson card

Old (`pages/home/NextLessonCard.tsx`): a wide 16:7 photo on top, then the words, then progress and Start.

New: the photo (6.5rem square) and the words side by side in `.next-card__top`, progress and Start under them in `.next-card__foot`. It wraps to the photo above the words when there is no room. This is the size Devin picked for Make it yours on Dec 30.

### 3.3 Rows that open a screen

Old (`pages/log/LogPage.tsx`):

```tsx
<Link to={`/log/entries/${entry.id}`} id={entryLinkId(entry.id)}>
```

New:

```tsx
<Link to={`/log/entries/${entry.id}`} className="row-link" id={entryLinkId(entry.id)}>
...
<RowArrow />
```

`.row-link` takes away the underline and gives the link a layer over its whole row (`::after { position: absolute; inset: 0 }` on a positioned row). The one other link a row can hold ("No baby yet") sits above that layer with `z-index: 1`, so it keeps its own press. Your account's three loose links became one card of the same rows (`.row-list`).

### 3.4 The manifest shortcut

New (`public/manifest.webmanifest`):

```json
"shortcuts": [{ "name": "Start tummy time", "short_name": "Tummy time",
  "url": "/start-tummy-time", "icons": [{ "src": "/icons/shortcut-timer-96.png", "sizes": "96x96" }, ...] }]
```

The icon is the Phosphor "timer" glyph (MIT, in `CREDITS.md`) on the app's green. `node scripts/render-icons.mjs` draws its PNGs and the 1024 px store icon, which is kept in `store-assets/`, outside `public/`, so no phone downloads it.

### 3.5 Fixes from the walk

- About (demo): each label goes above its code, so `DEMQ 2345 TEST` keeps one line.
- Add to home screen: a step whose picture is a word ("Install") widens the picture (`minmax(3rem, max-content)`) and the picture keeps its own width (`justify-self: start`).
- The offline note keeps the normal gap above the page.

## 4. How to build it yourself

1. Change the token, then search `styles.css` for every `flex-wrap: wrap` group that holds two `.btn`s and give it the stack gap.
2. Make a row component's link a `.row-link`, put the row in `position: relative`, add `<RowArrow />` last.
3. Add the shortcut to the manifest, draw its icon, run `render-icons.mjs`, and drop the shortcut in `build-demo.mjs`.

## 5. How to run it

```bash
pnpm build:shared
cd apps/web && npx vitest run        # unit tests, including styles.test.ts's wrapped-buttons check
npx tsc --noEmit -p tsconfig.json    # types
```

Run in: Git Bash or any terminal, in the repo folder. The demo screen tour runs in CI ("Demo build on three phone sizes") and keeps a screenshot of every screen.

## 6. Left for later

- The slim-buttons walk measures at 100% text only, where few groups wrap. The styles test covers the wrapping groups by their CSS; a 200% text pass in the browser walk would catch a new group without a list.

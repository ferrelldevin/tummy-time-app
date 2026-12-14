# Swapping the palette to Oat and sage

Devin picked "Oat and sage" in the TeleTummy design studio as the working look for the demo (not final). This chapter changes the app's colours to it, trims capsule shapes, and recolours the placeholder icon. No screen, string, stored field or lesson changed.

**Where this stands.** Draft for review. Unit tests, lint, types and all 33 demo browser tests (axe on every screen, three phone sizes, day and night) pass. Not yet tried on a real phone.

## 1. What was built

| Change | Where |
|---|---|
| Day and night colours: oat page, white cards, sage actions, sage tints | `apps/web/src/design/tokens.css` |
| Card corners 20 px to 16 px (Material 3 "large") | `apps/web/src/design/tokens.css` |
| Buttons 12 px corners; chips, tags, the lesson meta label and the done note 8 px. Progress bars, dots and the tab icon keep their capsule | `apps/web/src/styles.css` |
| Browser bar colour and install colours | `apps/web/index.html`, `apps/web/public/manifest.webmanifest` |
| Placeholder icon in the new token colours, PNGs re-rendered | `apps/web/public/icons/` |
| The night-theme test's expected page colour | `apps/web/e2e-demo/demo.spec.ts` |
| Colour and corner rows | `docs/design/README.md` |

## 2. Why this way

**Only token values move.** Every screen reads its colours from `tokens.css`, so changing the values there re-themes the whole app. No component file changed. To try another palette, change the same lines again.

**The tests decide if a colour is allowed.** `tokens.test.ts` checks every text and background pair in both themes against WCAG AA. All pairs passed on the first run. Sage `#3d6b54` on white is 6.1 to 1.

**Clay stays as the accent.** The studio's peach accent (`#e9a27a`) is only 2.1 to 1 on white, and the app uses the accent for small text labels. So the text-safe clay `#9c4f1e` stays, and the peach is used where it is decoration only: the mat in the drawings and the icon.

**Fewer capsules.** Devin felt the look was pill-heavy. Apple and Material 3 both keep capsules for a few parts and use plain rounded corners for buttons and labels, so this follows them.

**One test value changed, with a reason.** The demo test checks that the night theme is showing by reading the page colour. That colour is now `#121815`, so the expected value moved with it. The check itself is unchanged.

## 3. Old -> new

`tokens.css`, day theme:

```css
/* old */
--color-bg: #f7f2ea;
--color-primary: #0c5660;
--radius-2: 1.25rem;

/* new */
--color-bg: #f4f1ea;
--color-primary: #3d6b54;
--radius-2: 1rem;
```

`styles.css`, buttons:

```css
/* old */
.btn { border-radius: var(--radius-pill); }

/* new */
.btn { border-radius: var(--radius-1); }
```

## 4. How to build it yourself

1. Pick the new values for each `--color-*` line, day and night, as 6-digit hex.
2. Run `pnpm --filter @tummy/web exec vitest run src/design src/install`. A failing pair names the two tokens; darken the text or lighten the ground until it passes.
3. If the primary or page colour changed, update `theme-color` in `index.html` and `manifest.webmanifest` (a test checks they match), then the icon SVG, then `node scripts/render-icons.mjs`.
4. Run the demo browser tests: `pnpm test:e2e:demo -- --trace off`.

## 5. How to run it

`pnpm build:demo`, then open the demo folder as in `docs/demo.md`. Switch the phone to dark mode to see the night theme.

## Credit

Palette: the "Oat and sage" preset from the TeleTummy design studio (drafted with Claude, picked by Devin). Corner scale: Material Design 3 (Google). Sizes and targets: Apple Human Interface Guidelines. Drafted with Claude; Devin reviews.

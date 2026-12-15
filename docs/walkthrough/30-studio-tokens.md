# The studio's look, part 1: palette, type, shape and depth

Devin set the look in the design studio (a page with presets and a live phone preview) and asked for the current settings to be used. The studio saves its picks: the "Oat and sage" preset, light mode first, the Nunito typeface, 21 px corners, compact spacing and soft depth. This chapter moves those picks into the one file that holds the app's look, `apps/web/src/design/tokens.css`. Part 2 (chapter 31) does the layout picks: the tab bar, progress dots, the "done" bar and the icons.

**Where this stands.** Looks only. No data or screens changed. The logo is now "First lift", which Devin picked from the studio's shortlist of two; the other, "Embrace", is kept.

## 1. What was built

| Change | Where |
|---|---|
| Sage palette by day and by night, every pair still passing the contrast test | `apps/web/src/design/tokens.css` |
| Nunito replaces Atkinson Hyperlegible Next and Fraunces; one variable file, served from our own server | `apps/web/src/design/fonts/`, `tokens.css`, `CREDITS.md` |
| Compact scale: 6 px spacing rhythm, 16 px body, 32 px page heading | `tokens.css` |
| Corners: 21 px cards, 16 px controls | `tokens.css` |
| Soft depth: cards rest on a soft shadow, not a line | `tokens.css`, `apps/web/src/styles.css` |
| Status bar colors, install manifest and the placeholder app icon in the new colors | `apps/web/index.html`, `apps/web/public/manifest.webmanifest`, `apps/web/public/icons/` |
| The design reference and the style guide page's labels | `docs/design/README.md`, `apps/web/src/strings/styleguide.en.ts` |

## 2. Why this way

**Tokens first.** Every color, size and shadow in the app comes from `tokens.css`, so changing that one file restyles every screen, and the components need no edit. That is the reason the design system was built around tokens in the first place (chapter 14).

**The studio's peach cannot be text.** The studio's accent, peach `#e9a27a`, has a contrast of about 2.1 to 1 on white. Text needs 4.5 to 1. So `--color-accent`, which colors small labels, became a darker terracotta from the same hue, `#a04e25`, and the peach itself is kept as `--color-accent-fill` for decoration only (the current progress dot in part 2).

**Check every pair, in both themes.** `tokens.test.ts` reads `tokens.css` and checks each text pair at 4.5 to 1 and each line color at 3 to 1, day and night. The first try at the chart bar color (`#6a9580`) failed on the page (2.99) and the sunken rail (2.71); `#57836d` passes. The test caught it before a person did.

**A transparent border, not none.** Soft depth means no card outline. Every card-like surface (cards, dialogs, the timer, checks, steps) takes its border from one token, `--color-card-edge`, set to transparent, so they all look the same. Windows high-contrast mode removes shadows, so a card with no border would vanish there. A transparent border is invisible normally and drawn in that mode.

**Errors are not urgent.** The first palette gave form errors the same red as "When to call". The urgent red has to mean one thing, so errors got a deeper red, and a new test in `tokens.test.ts` fails if the two ever match again.

**Keep token names.** `--color-teal-soft` is now a sage tint, but the name stays, because renaming it touches every component for no gain to the user. The design reference says so.

**One trade-off to know.** Atkinson Hyperlegible Next was drawn for readers with low vision. Nunito is clear and open but was not made for that. Devin picked Nunito in the studio; the old files are in git history if that changes.

## 3. Old -> new

`apps/web/src/design/tokens.css`, the action color and the body text size:

```
--color-primary: #0c5660;      ->  --color-primary: #3d6b54;
--font-size-body: 1.0625rem;   ->  --font-size-body: 1rem;
--space-5: 1.5rem;             ->  --space-5: 1.125rem;
--radius-2: 1.25rem;           ->  --radius-2: 1.3125rem;
```

`apps/web/src/styles.css`, a card:

```
border: 1px solid var(--color-hairline);
->
border: 1px solid transparent;
```

### The logo, old -> new

Old, `BrandMark.tsx` (a baby on their tummy under a crescent moon, colors from the illustration tokens):

```tsx
<svg className="brand__mark" viewBox="0 0 40 40" aria-hidden="true" focusable="false">
  <rect width="40" height="40" rx="11" fill="var(--color-primary)" />
  {/* crescent moon path in --color-ill-mat, baby body and head in --color-on-primary */}
</svg>
```

New, `BrandMark.tsx` (the studio's "First lift": a baby on a mat lifting their head; "Embrace" kept as `BrandMarkEmbrace`):

```tsx
function FirstLift({ p, a }: { p: string; a: string }) {
  return (
    <>
      <rect x="6.5" y="49.5" width="51" height="5" rx="2.5" fill={a} />
      <path d="M9 46c0-6 6-10 14-10h9c6 0 10 3 12 10z" fill={p} />
      <circle cx="45" cy="25" r="9" fill={p} />
    </>
  );
}
// both marks are drawn on the studio's 64-unit grid, then halved and centred on the 40-unit tile
function Tile({ children, at = "4 2.4" }: { children: ReactNode; at?: string }) {
  return (
    <svg className="brand__mark" viewBox="0 0 40 40" aria-hidden="true" focusable="false">
      <rect width="40" height="40" rx="11" fill="var(--color-primary)" />
      <g transform={`translate(${at}) scale(0.5)`}>{children}</g>
    </svg>
  );
}
export function BrandMark() {
  return <Tile><FirstLift p="var(--color-on-primary)" a="var(--color-brand-accent)" /></Tile>;
}
export function BrandMarkEmbrace() {
  return <Tile at="2.4 3"><Embrace p="var(--color-on-primary)" a="var(--color-brand-accent)" /></Tile>;
}
```

Old -> new, `tokens.css`: no brand token -> `--color-brand-accent`, peach `#eeb08f` by day and dark terracotta `#843f1e` at night. The night tile is light sage, where the old peach measured 1.43:1 and nearly vanished; the new value is 3.89:1, and `tokens.test.ts` checks the pair in both themes.

Old -> new, `public/icons/icon.svg`: the moon drawing -> the same three First lift shapes inside `<g transform="translate(51.2 30.72) scale(6.4)">`, in fixed colors (`#3d6b54`, `#ffffff`, `#eeb08f`), because an app icon cannot read the page's tokens. The mat is two units shorter than the studio's (`6.5` to `57.5` instead of `5.5` to `58.5`) so its ends stay well inside the circle Android keeps of a maskable icon.

Old -> new, `Styleguide.tsx` and `styleguide.en.ts`: one mark with the note "a stand-in" -> First lift with the note "picked from the design studio's shortlist for now. Not the client's logo", and a second row showing Embrace with the catalog string `brandAlt`.

Why: the colors are token names, not hex codes, so the mark follows day and night with the rest of the app. The mark is decoration (the app's name sits next to it as text), so it is hidden from screen readers. `BrandMark.test.tsx` checks both marks for that, and that every fill and stroke is a token.

## 4. Build it yourself

1. Read the studio's saved state. It lists the preset, mode, font, radius, density and depth.
2. Take each color from the studio's preset. The "Oat and sage" light values used here: page `#f4f1ea`, card `#ffffff`, ink `#1f2a24`, sage `#3d6b54`, peach `#e9a27a`. The studio's exported tokens are kept with the project's design files, outside this repo. Put each color in `tokens.css` as 6-digit hex (the test reads only that form).
3. Run `pnpm --filter @tummy/web exec vitest run src/design/tokens.test.ts`. Darken any color that fails until it passes; keep the hue.
4. Get the font: `npm pack @fontsource-variable/nunito@5.3.1` in an empty folder outside the repo, unpack it, and copy `files/nunito-latin-wght-normal.woff2` and `LICENSE` into `apps/web/src/design/fonts/`. Replace the old `@font-face` rules with one for Nunito, weights 200 to 1000.
5. Change the spacing, type, radius and shadow tokens. Keep every font size at 1rem or more.
6. Update the theme colors in `index.html` and `manifest.webmanifest` and the colors in `public/icons/icon.svg`; `manifest.test.ts` checks they match the tokens. Then render the PNG icons with `node scripts/render-icons.mjs`.
7. Update `CREDITS.md` and `docs/design/README.md`.

## 5. Run it

```
pnpm lint
pnpm typecheck
pnpm --filter @tummy/web test
pnpm --filter @tummy/web build
pnpm check:size
pnpm dev
```

Open the app on a phone-sized window. Cards sit on a soft shadow, buttons are sage green, and every word is in Nunito. Turn on the phone's dark mode to see the night palette.

## 6. Left open

- The PNG app icons were drawn here with Pillow from the SVG's shapes, because this cloud container has no browser for `render-icons.mjs`. Run that script on a computer with Playwright's Chromium to redraw them the usual way; the result should look the same.
- The logo is a pick "for now", not the client's logo. Embrace stays in `BrandMark.tsx` so a swap is one line.
- Real photos still wait on the client.

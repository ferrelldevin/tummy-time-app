# The logo, redrawn: First lift as one shape

Devin asked for another pass on the logo, compared three options side by side and picked "First lift, redrawn". This chapter puts that drawing everywhere the old one showed. Nothing else about the style changes.

**Where this stands.** The header, the install card, the home screen icons, the Android icon and the browser tab all show the new drawing. Checked with unit tests, lint, types, build, the size check and pictures by day and night. Not tried on a real phone. Not published to the live demo.

## 1. What was built

| Place | Old | New | File |
|---|---|---|---|
| Header and install card | A half dome, a loose circle and a thin mat | One baby shape (foot, body, lifted head, arm) on a thicker mat | `apps/web/src/components/BrandMark.tsx` |
| Colors | The action color, which turns light sage at night | Three logo tokens, the same by day and night | `apps/web/src/design/tokens.css` |
| Home screen, iPhone and others | Old art at 80% of the tile | New art, filling the tile | `apps/web/public/icons/icon.svg`, three PNGs |
| Home screen, Android | The same file as the others | Its own file at 76%, so a circle crop never cuts it | `apps/web/public/icons/icon-maskable.svg`, one PNG |
| Browser tab | `icon.svg` | A small cut, a little heavier, for 32 px and under | `apps/web/public/icons/favicon.svg` |
| Old drawing | In use | Kept | `docs/design/logo-archive/` |

## 2. Why this way

- **One shape.** In the old mark the head floated off the body, and cold readers saw a lamp or a snail. A joined neck and an arm say "baby on their tummy, head up".
- **Its own colors.** The old tile used the action color, so at night the logo turned pale green with a black baby. A logo should look the same everywhere, the home screen included. The new tokens have no night value on purpose, and a test says so.
- **Two cuts.** At 16 px the full drawing's gap to the mat closes up. The small cut has thicker limbs and a wider gap. In the app the mark is 36 px and 44 px, so both use the full drawing.
- **Two icon sources.** Android may crop an icon to a circle that keeps only the middle 80%. One drawing for both would have to be small everywhere.

## 3. The steps, in order, old -> new

1. `tokens.css`: no logo tokens -> `--color-logo-tile` (#3d6b54), `--color-logo-figure` (#ffffff), `--color-logo-mat` (#eeb08f). `--color-brand-accent` stays for the Embrace mark on the style guide page.
2. `BrandMark.tsx`: three loose shapes at half size -> the picked drawing on its own 64-unit tile.
3. `public/icons/`: one source -> `icon.svg`, `icon-maskable.svg` and `favicon.svg`. `index.html` now links `favicon.svg`.
4. `scripts/render-icons.mjs`: every PNG from `icon.svg` -> each PNG names its source.
5. Tests: the baby and the mat in the header must be the same shapes as in both icon files; the Android icon must fit the circle; the tab icon must be its own, heavier drawing; each SVG may use only the three logo colors; the baby and the mat must be at least 3:1 on the tile; the tokens must have no night value; the tab icon must be the small cut.

## 4. Build it yourself, and run it

Runs in: a terminal, in the repo folder
```bash
pnpm icons
pnpm --filter @tummy/web test
pnpm dev
```

- `pnpm icons` draws the four PNGs again from the two sources. It needs Playwright's Chromium.
- The tests fail if the header and the icon SVGs ever drift apart. They do not look inside the PNGs, so run `pnpm icons` after any change to an SVG.
- `pnpm dev` starts the app. Look at the header, then switch the phone or browser to dark mode: the logo stays the same.

## 5. To take it back

Revert this pull request. The old drawing is also kept in `docs/design/logo-archive/first-lift-studio.svg`.

## 6. Left open

- A phone that already has the app on its home screen may keep the old icon until it is added again. The phone decides that, not the app.
- The mark is a stand-in until the client sends or approves a logo. It has had a quick look for similar logos, not a trademark search.

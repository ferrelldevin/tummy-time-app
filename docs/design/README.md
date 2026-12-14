# TeleTummy design system

The short reference for anyone changing how the app looks. The values live in one file, `apps/web/src/design/tokens.css`. The components that use them are in `apps/web/src/components/`, and their styles are in `apps/web/src/styles.css`. To see everything on one page, run `pnpm dev` and open `/styleguide` (development only).

## The idea

A calm, warm nursery at night. The person using the app is tired, often holding a baby, often in the dark. So:

- **Few colors, used with discipline.** Oat paper, one sage green for actions, one clay accent for small marks, soft tints for grouping. The urgent red means "When to call" and nothing else.
- **Strong type hierarchy.** A warm serif for headings, a low-vision typeface for every word a caregiver reads or taps.
- **Soft but precise shapes.** One radius scale, one shadow scale, a 4 px rhythm.
- **Quiet motion.** Things settle in once and then stay still. Nothing moves when the phone asks for reduced motion.

## Color

Every color is a token. Never type a hex value outside `tokens.css`. Write tokens as 6-digit hex so `tokens.test.ts` can check them.

| Token | Day | Night | Use it for |
|---|---|---|---|
| `--color-bg` | oat paper | deep sage green | The page |
| `--color-surface` | white | lifted sage green | Cards, fields, the bottom bar |
| `--color-surface-sunk` | darker paper | darker than the page | Tracks: progress bars, chart rails, the family code |
| `--color-text` | ink | warm off-white | All body text |
| `--color-text-muted` | grey-green | soft grey | Hints, meta lines, inactive tabs |
| `--color-primary` | sage | soft sage | Buttons, links, the current tab, done trail |
| `--color-accent` | clay | amber-peach | Small marks only: kicker labels, the next lesson's ring, today's bar, icon badges |
| `--color-urgent` | crimson | crimson | "When to call" only |
| `--color-teal-soft`, `--color-sun-soft`, `--color-sage-soft`, `--color-lilac-soft` | pale tints | deep tints | Grouping cards and illustration backgrounds. `sun-soft` is the clay accent's tint |
| `--color-info-bg`, `--color-success-bg`, `--color-danger-bg` | pale tints | deep tints | Alert backgrounds |
| `--color-danger`, `--color-success` | deep red, green | light red, green | Error and done text and edges |
| `--color-border` | grey | grey | Edges of controls (3:1 against the page) |
| `--color-hairline` | warm line | dark line | Card edges and dividers (decoration, not a control edge) |
| `--color-focus` | blue | light blue | The focus ring, always |
| `--color-ill-*` | drawing colors | dimmed drawing colors | Illustrations only |

### Rules

- **Contrast.** Every text pair passes 4.5:1 and every control edge 3:1, in both themes. `tokens.test.ts` checks each pair; if you add a new place where text sits on a color, add the pair to the test.
- **Clay is never a button fill.** It sits near the urgent red in brightness, so it stays small (lines, rings, icons, a label), and the two are different hues (orange-brown and crimson).
- **The urgent red is only for "When to call".** If something else needs to look serious, use `--color-danger` text on `--color-danger-bg`.
- **Never color alone.** Every state also changes shape, weight, an icon or a word: the current tab gets a pill and heavier text, a wrong answer gets a dashed edge, locked lessons get a lock and the words "Opens after".
- **Night is its own palette, not an inverted day.** Surfaces are blue-green, text is warm off-white, drawings dim a little.

## Type

| Token | Size | Face | Use |
|---|---|---|---|
| `--font-size-display` | 2.75rem | Fraunces | Rare, very large titles |
| `--font-size-h1` | 2.125rem | Fraunces | The page title (one per screen) |
| `--font-size-h2` | 1.5625rem | Fraunces | Section headings, question titles, big numbers |
| `--font-size-h3` | 1.25rem | Fraunces 600 | Small headings in cards |
| `--font-size-lead` | 1.1875rem | Atkinson | The first line of a screen, card titles, lesson text |
| `--font-size-body` | 1.0625rem | Atkinson | Everything else |
| `--font-size-small` | 1rem | Atkinson | Fine print and meta lines (never smaller than 1rem) |

- **Atkinson Hyperlegible Next** (Braille Institute) sets every word a caregiver reads or taps: body, buttons, labels, lesson titles in lists, numbers in the timer and chart. It was chosen for readers with low vision; do not replace it.
- **Fraunces** sets headings only (`h1`, `h2`, `h3`, `.question__title`, `.big-number`, step numbers). It is cut down to weights 400 to 700, optical size 14 to 96, Soft 50, Wonky off. The browser picks the optical size from the text size (`font-optical-sizing: auto`), so a large title gets finer detail and a small heading stays sturdy.
- **Sizes are in rem**, so text grows with the phone's own setting. Every layout is checked at 200% text on a 320 px wide screen.
- **Do not set long text in Fraunces.** Headings only.

### How the Fraunces file was made

The full variable font has four axes and is about 120 KB for latin alone. Fixing the axes the app does not need halves it. Run these in a new, empty folder outside the repo; nothing here is added to the project.

Runs in: a terminal (Git Bash, macOS or Linux), in an empty folder

```bash
npm pack @fontsource-variable/fraunces@5.3.2
mkdir ex && tar -xzf fontsource-variable-fraunces-5.3.2.tgz -C ex
python3 -m venv venv && ./venv/bin/pip install fonttools brotli
./venv/bin/python -I -c "
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer
f = TTFont('ex/package/files/fraunces-latin-full-normal.woff2')
f = instancer.instantiateVariableFont(f, dict(opsz=(14, 96), wght=(400, 700), SOFT=50, WONK=0))
f.flavor = 'woff2'
f.save('fraunces-latin-soft50-wght400-700-opsz14-96.woff2')
"
```

Copy the result and `ex/package/LICENSE` (as `OFL-Fraunces.txt`) into `apps/web/src/design/fonts/`.

## Space, shape and depth

| Scale | Tokens | Values |
|---|---|---|
| Space | `--space-1` to `--space-7` | 4, 8, 12, 16, 24, 32, 48 px |
| Radius | `--radius-0`, `-1`, `-2`, `-3`, `-pill` | 8 (small parts, chips, tags), 12 (buttons, controls), 16 (cards), 28 (hero art), pill (progress bars, dots, the tab icon). Material 3's corner scale |
| Elevation | `--shadow-1`, `-2`, `-3` | Rests on the page; lifted (main action, next lesson, timer); floating (dialog) |
| Tap target | `--target-min` | 45 px, one more than the 44 px minimum |

- Space inside a card is smaller than space between cards; a screen's parts are 24 px apart, a heading and its first line 16 px.
- Shadows are tinted warm brown by day, never grey, and are only black at night.
- A tinted card (`soft-card--teal`, `--sun`, `--lilac`) has no shadow; a white card has a hairline and `shadow-1`.
- Borders mean "you can tap this" (fields, choices, secondary buttons) or "locked" (dashed). Cards use a hairline instead.

## Motion

Every animation and transition sits inside `@media (prefers-reduced-motion: no-preference)`. Tokens: `--duration-1` (160 ms, hover and press), `--duration-2` (320 ms, a screen coming in), `--duration-3` (560 ms), `--ease-out`, `--ease-in-out`.

- A screen fades and lifts in once. Drawings settle in once. Then nothing moves beside text (WCAG 2.2.2).
- Pressing a card or button scales it to 98%.
- The breathing circle grows and shrinks over 4 seconds; that is its job.

## Components

| Component | Notes |
|---|---|
| Button / Link | Primary (sage fill) and secondary (white with sage edge), 12 px corners. `btn--hero` is the one big Home action. A link that goes somewhere is a link, even when it looks like a button |
| Card, soft-card | White card with hairline, or a tinted card without shadow |
| Alert | Tinted panel with a thick left edge, an icon and a word ("Note", "Done", "Problem") |
| TextField, PinField | Visible label, hint above, error in words below |
| Dialog | Browser `<dialog>`, largest radius, `shadow-3` |
| LessonRow | Drawing, number badge, title, minutes, state. `next` lifts the next lesson with a clay ring |
| Journey | `ol.lesson-rows--journey`: a trail through the drawings that turns solid teal as lessons are done |
| PhotoSlot | A frame for the client's photos; shows the drawing until a photo exists or if it fails to load |
| BottomBar | Four stops; a pill behind the current icon; "When to call" always in the urgent red |
| StateViews | Loading, empty, error with "Try again", offline. Use them; do not make new ones |

## Illustrations

`apps/web/src/components/Illustration.tsx`. Placeholders until the client's art or photos arrive.

- Flat fills, no outlines. Strokes only for small features (hair, eyes, mouth, "z" marks), round-capped, in `--color-ill-hair`.
- Three skin tones, rotated by `tone`, so the families are not all the same.
- One soft tint per scene, and the same window-light halo at the top right of every scene.
- Light details use `--color-ill-light`, which dims at night.
- Cut-out shapes (the crescent moon) are one path. Never paint the background tint over a shape to hide part of it: the window light makes the cover show as a dark patch. `Illustration.test.tsx` checks this.
- Decorative: `aria-hidden`, unless a screen truly needs the picture (the picture sort passes `alt`).
- No stock photos, no AI-made images, and never a photo of a baby. Real photos come from the client and go in a `PhotoSlot`.

## Brand

`BrandMark.tsx` is a baby on their tummy lifting their head, under a crescent moon, on a 40-unit grid with the art inside the middle 60%. `public/icons/icon.svg` is the same drawing at 12.8 times; `pnpm icons` renders the PNG icons from it (needs Playwright's Chromium). The name comes from `en.appName` in the string catalog, so a new name changes in one place. The mark is a stand-in until the client sends a logo.

## Do and don't

| Do | Don't |
|---|---|
| Use a token for every color, size, radius and shadow | Type a hex value or a px size in a component |
| Keep one primary button per screen part | Put two teal buttons side by side as equals |
| Use the clay accent for one small mark at a time | Fill a button or a large area with clay |
| Keep the urgent red for "When to call" | Use red to make other things look important |
| Give every state a shape, word or icon as well as a color | Show a state by color alone |
| Check new screens at 320 px, 200% text, night theme, reduced motion | Check only a wide screen in day mode |
| Put every word in the string catalog | Write words in a component |

Written with AI assistance. Waiting for review by Devin Ferrell.

# TeleTummy design system

The short reference for anyone changing how the app looks. The values live in one file, `apps/web/src/design/tokens.css`. The components that use them are in `apps/web/src/components/`, and their styles are in `apps/web/src/styles.css`. To see everything on one page, run `pnpm dev` and open `/styleguide` (development only).

## The idea

Calm, warm and compact. The person using the app is tired, often holding a baby, often in the dark. The current look is the one Devin picked in the design studio: the "Oat and sage" preset, light mode first, Nunito, 21 px card corners, compact spacing and soft depth; its layout picks are in too: a floating pill tab bar, Phosphor icons (filled for the tab you are on), progress dots, a short "Lesson done" bar, the next lesson's picture on top of its card, and Home in the studio's saved order. By Devin's decision Home leads with "Start tummy time" and a small "Baby crying?" pill, then the studio's four sections: the next lesson card, today, when to call, and "Your lessons". The studio's saved state is checked in as `studio-picks.json` in this folder: its own field names and values (`studio`), what each Home key means in the studio's code (`homeSections`), and every place the app knowingly differs, with why and who decided (`departures`). Tests fail the build if Home's sections drift from the studio's order or meaning, or the tab bar from `tabs`. When the picks change, update that file first, then apply them here in tokens.css. So:

- **Few colors, used with discipline.** Warm oat paper, one sage green for actions, one terracotta accent for small marks, soft tints for grouping. The urgent red means "When to call" and nothing else.
- **One friendly typeface.** Nunito sets everything; headings use its heavy weight.
- **Soft but precise shapes.** One radius scale, one soft shadow scale, a compact 6 px rhythm.
- **Quiet motion.** Things settle in once and then stay still. Nothing moves when the phone asks for reduced motion.

## Color

Every color is a token. Never type a hex value outside `tokens.css`. Write tokens as 6-digit hex so `tokens.test.ts` can check them.

| Token | Day | Night | Use it for |
|---|---|---|---|
| `--color-bg` | warm oat | deep green-black | The page |
| `--color-surface` | white | lifted green-black | Cards, fields, the bottom bar |
| `--color-surface-sunk` | darker oat | darker than the page | Tracks: progress bars, chart rails, the family code |
| `--color-text` | green-black ink | soft off-white | All body text |
| `--color-text-muted` | grey-green | soft grey | Hints, meta lines, inactive tabs |
| `--color-primary` | sage green | light sage | Buttons, links, the current tab, done trail |
| `--color-accent` | terracotta | peach | Small marks only: kicker labels, the next lesson's ring, today's bar, icon badges |
| `--color-urgent` | crimson | crimson | "When to call" only |
| `--color-teal-soft`, `--color-sun-soft`, `--color-sage-soft`, `--color-lilac-soft` | pale tints | deep tints | Grouping cards and illustration backgrounds. `sun-soft` is the accent's tint. `teal-soft` is now a sage-green tint; the name is kept so components need no change |
| `--color-accent-fill` | peach | peach | Decorative fills only (the current progress dot, with the layout picks). Never text: it fails text contrast by day |
| `--color-info-bg`, `--color-success-bg`, `--color-danger-bg` | pale tints, a step deeper than the oat page (about 1.13 to 1) | deep tints | Notice backgrounds (alerts, the update notice, the done message) and a lesson's key point, each on `--shadow-1` so it reads as a soft panel |
| `--color-danger`, `--color-success` | deep red (darker than the urgent red, and tested to differ), green | light red, green | Error and done text and edges |
| `--color-border` | grey | grey | Edges of controls (3:1 against the page) |
| `--color-hairline` | warm line | dark line | Dividers and the bottom bar's top edge (decoration, not a control edge) |
| `--color-card-edge` | transparent | transparent | The border of every card-like surface. Invisible, so cards rest on their shadow; drawn only in Windows high-contrast mode |
| `--color-logo-tile`, `--color-logo-figure`, `--color-logo-mat` | green, white, peach | the same | The logo only. No night values, on purpose |
| `--color-focus` | blue | light blue | The focus ring, always |
| `--color-ill-*` | drawing colors | dimmed drawing colors | Illustrations only |

### Rules

- **Contrast.** Every text pair passes 4.5:1 and every control edge 3:1, in both themes. `tokens.test.ts` checks each pair; if you add a new place where text sits on a color, add the pair to the test.
- **Terracotta is never a button fill.** It sits near the urgent red in brightness, so it stays small (lines, rings, icons, a label), and the two are different hues (orange-brown and crimson).
- **The urgent red is only for "When to call".** If something else needs to look serious, use `--color-danger` text on `--color-danger-bg`.
- **Never color alone.** Every state also changes shape, weight, an icon or a word: the current tab gets a pill and the filled icon, a wrong answer gets a dashed edge, locked lessons get a lock and the words "Opens after".
- **Night is its own palette, not an inverted day.** Surfaces are deep green-black, text is soft off-white, drawings dim a little.

## Type

| Token | Size | Face | Use |
|---|---|---|---|
| `--font-size-display` | 2.5rem | Nunito 800 | Rare, very large titles |
| `--font-size-h1` | 2rem | Nunito 800 | The page title (one per screen), the large header |
| `--font-size-h2` | 1.375rem | Nunito 800 | Section headings, question titles, big numbers |
| `--font-size-h3` | 1.1875rem | Nunito 800 | Small headings in cards |
| `--font-size-lead` | 1.125rem | Nunito | The first line of a screen, card titles, lesson text |
| `--font-size-body` | 1rem | Nunito | Everything else (16 px, the studio's compact size) |
| `--font-size-small` | 1rem | Nunito | Fine print and meta lines (never smaller than 1rem) |

- **Nunito** sets every word: body, buttons, labels, headings, numbers. It is one variable file (weights 200 to 1000, about 39 KB) from the @fontsource-variable/nunito package, served from our own server.
- It replaced Atkinson Hyperlegible Next (a typeface made for readers with low vision) and Fraunces (headings) when the studio pick was applied. Both are in the git history if a later pick brings them back.
- **Sizes are in rem**, so text grows with the phone's own setting. Every layout is checked at 200% text on a 320 px wide screen.

### How the Nunito file was taken

Runs in: a terminal (Git Bash, macOS or Linux), in an empty folder outside the repo

```bash
npm pack @fontsource-variable/nunito@5.3.1
mkdir ex && tar -xzf fontsource-variable-nunito-5.3.1.tgz -C ex
```

Copy `ex/package/files/nunito-latin-wght-normal.woff2` and `ex/package/LICENSE` (as `OFL-nunito.txt`) into `apps/web/src/design/fonts/`.

## Space, shape and depth

| Scale | Tokens | Values |
|---|---|---|
| Space | `--space-1` to `--space-7` | 3, 6, 9, 12, 18, 24, 36 px (compact) |
| Radius | `--radius-0`, `-1`, `-2`, `-3`, `-pill` | 8 (small parts and labels), 16 (controls and buttons), 21 (cards), 28 (hero art), pill (tab bar, current lesson dot, round icon buttons only) |
| Elevation | `--shadow-1`, `-2`, `-3` | Soft depth: rests on the page; lifted (main action, next lesson, timer); floating (dialog, tab bar) |
| Tap target | `--target-min` | 45 px, one more than the 44 px minimum |
| Button height | `--control-height`, `--control-height-large` | 40 px drawn, with an invisible tap layer (`.btn::after`) that keeps the target at 45 px; 48 px for a large button (a screen's main action), a full target on its own. A rule that gives one button its own height (the timer's Start, the Home hero) wins over these |

- Space inside a card is smaller than space between cards; a screen's parts are 18 px apart, a heading and its first line 12 px.
- Shadows are soft: a faint contact shadow plus a wide, low blur. Darker at night.
- A tinted card (`soft-card--teal`, `--sun`, `--lilac`) has no shadow; a white card has `shadow-1` and a transparent border (it shows only in Windows high-contrast mode).
- Borders mean "you can tap this" (fields, choices, secondary buttons) or "locked" (dashed). Cards use a shadow instead.

## Motion

Every animation and transition sits inside `@media (prefers-reduced-motion: no-preference)`. Tokens: `--duration-1` (160 ms, hover and press), `--duration-2` (320 ms, a screen coming in), `--duration-3` (560 ms), `--ease-out`, `--ease-in-out`.

- A screen fades and lifts in once. Drawings settle in once. Then nothing moves beside text (WCAG 2.2.2).
- Pressing a card or button scales it to 98%.
- The breathing circle grows and shrinks over 4 seconds; that is its job.

## Components

| Component | Notes |
|---|---|
| Button / Link | Primary (sage fill) and secondary (white with sage edge), with the studio's 16 px control corner (0.75 x the 21 px card corner), not a pill. Home's two quick actions are `home-tile`s: "Start tummy time" (filled) and "Baby crying? Try this" (lilac), side by side under the lesson card, icon over words; at large text they stack. A link that goes somewhere is a link, even when it looks like a button |
| Card, soft-card | White card with soft shadow, or a tinted card without shadow |
| Alert | Quiet inline notice: a soft tint (sage for notes and done, soft red for problems) on the resting shadow, a small Phosphor icon and a bold word ("Note", "Done", "Problem"). No coloured side stripe on either side, anywhere (`no-side-stripes.test.ts` fails on one); as wide as its words, up to the column |
| TextField, PinField | Visible label, hint above, error in words below |
| Dialog | Browser `<dialog>`, largest radius, `shadow-3` |
| LessonRow | Drawing, number badge, title, minutes, state. `next` lifts the next lesson with a terracotta ring |
| Journey | `ol.lesson-rows--journey`: a trail through the drawings that turns solid sage as lessons are done |
| PhotoSlot | A frame for the client's photos; shows the drawing until a photo exists or if it fails to load |
| BottomBar | A floating pill with five tabs, the timer in the middle (Home, Lessons, Timer, Log, When to call); every tab is an icon over a muted word, as wide as its word, in one row from 360 px up; the current one gets a tinted pill and the filled icon; "When to call" has its phone in a small urgent-red chip, never a red pill or red words. At large page text the tabs wrap into rows and drop their icons (a container query on the bar) |
| Dots | One dot per lesson or step: done filled, current a longer peach pill, the rest hollow. Past 12, a bar. Hidden from screen readers; the words say it |
| DoneToast | "Lesson done" slides up for a moment after a lesson is marked done, just above the tab bar (BottomBar shares its height as `--bar-height`); hidden from screen readers, since focus goes to the done note. No slide with reduced motion |
| StateViews | Loading, empty, error with "Try again", offline. Use them; do not make new ones |

## Illustrations

`apps/web/src/components/Illustration.tsx`. Placeholders until the client's art or photos arrive. Since ADR 0020 nine everyday scenes show a sample photo (`scenePhotos.ts`); the drawings below are the fallback and the three scenes that must stay drawn (`mat-asleep`, `chest-asleep`, `guide`).

- Flat fills, no outlines. Strokes only for small features (hair, eyes, mouth, "z" marks), round-capped, in `--color-ill-hair`.
- Three skin tones, rotated by `tone`, so the families are not all the same.
- One soft tint per scene, and the same window-light halo at the top right of every scene.
- Light details use `--color-ill-light`, which dims at night.
- Cut-out shapes are one path. Never paint the background tint over a shape to hide part of it: the window light makes the cover show as a dark patch. `Illustration.test.tsx` checks this.
- Decorative: `aria-hidden`, unless a screen truly needs the picture (the picture sort passes `alt`).
- Photos (Dec 14, Devin: the client's "no AI photos" meant the flat drawings). Generated photos are allowed when the quality holds, they are legal to use, and the client approves them; otherwise real photos from the client, in a `PhotoSlot`. Every baby photo passes the safe-position check first (awake and watched, face clear, arms forward, nothing loose near the face, firm flat surface; asleep only on the back in an empty crib). Never a lifelike picture of an unsafe position. Warm daylight, the sage and oat palette, families of different backgrounds.

## Brand

`BrandMark.tsx` draws "First lift", redrawn: a baby on their tummy with their head up, on a mat. The baby is one shape. Devin picked this drawing from three compared options. The logo keeps its own colors, the same by day and night: a white baby (`--color-logo-figure`, 6.12:1) and a peach mat (`--color-logo-mat`, 3.28:1) on a green tile (`--color-logo-tile`).

| Drawing | Use it for | File |
|---|---|---|
| Full | Over 32 px: the header, the install card, the home screen icon | `BrandMark.tsx`, `public/icons/icon.svg` |
| Small cut, a little heavier | 32 px and under: the browser tab | `public/icons/favicon.svg` |
| Maskable, the full drawing at 76% | Android home screens, which crop to a circle | `public/icons/icon-maskable.svg` |

`pnpm icons` renders the PNG icons from `icon.svg` and `icon-maskable.svg` (needs Playwright's Chromium). Tests keep the app's drawing and the icon SVGs the same; run `pnpm icons` after changing an SVG, because no test looks inside the PNGs. The first drawing of First lift is kept in [logo-archive](logo-archive/README.md). The other mark from the design studio's shortlist, "Embrace" (`BrandMarkEmbrace`), stays in the code and shows on the style guide page. The name comes from `en.appName` in the string catalog, so a new name changes in one place. The mark is a stand-in until the client sends a logo.

## Do and don't

| Do | Don't |
|---|---|
| Use a token for every color, size, radius and shadow | Type a hex value or a px size in a component |
| Keep one primary button per screen part | Put two sage buttons side by side as equals |
| Use the terracotta accent for one small mark at a time | Fill a button or a large area with terracotta |
| Keep the urgent red for "When to call" | Use red to make other things look important |
| Give every state a shape, word or icon as well as a color | Show a state by color alone |
| Check new screens at 320 px, 200% text, night theme, reduced motion | Check only a wide screen in day mode |
| Put every word in the string catalog | Write words in a component |

Written with AI assistance. Waiting for review by Devin Ferrell.

# Quiet notices: no coloured side stripes

Devin looked at the app on a call and said the alert boxes looked "too AI sloppy": "the pills with the left side being colored." Every note, done message and problem in the app was a tinted box with a thick coloured bar down its left edge. The When to call card and each lesson's first line used the same bar. This chapter takes the stripe out everywhere, replaces it with a calmer notice that matches the design studio's picks (Oat and sage, Nunito, soft depth), and adds a test so the stripe cannot quietly come back.

**Where this stands.** Look only. No data, routes, stored fields or words a caregiver reads changed. One night colour moved by a shade (see step 4).

## 1. What was built

| Change | Where |
|---|---|
| The alert: no stripe, no outline; a soft tint, a 20 px Phosphor icon and the bold word "Note", "Done" or "Problem"; as wide as its words | `apps/web/src/styles.css` (`.alert`), `components/Alert.tsx` |
| Two tints instead of three: sage for notes and done messages, soft red for problems | same |
| The update notice and the "lesson done" note join the same family (same radius, no outline, no capsule) | `styles.css` (`.update-notice`, `.done-note`) |
| The When to call card: no red bar; the danger tint, a thin red edge all round, a red "!" mark and heavy words | `styles.css` (`.card:has(.emergency-line)`, `.emergency-line::before`) |
| A lesson's key point: no teal rule; bold words on the notices' sage tint with the soft shadow, rounded all round | `styles.css` (`.lesson-body p:first-child`) |
| The gap rows in the clinician review pack: a dashed box, not a bar | `src/content/review-pack.ts` |
| A test that fails on any side stripe, with a one-entry allow-list | `apps/web/src/no-side-stripes.test.ts` |
| Contrast checks for the new pairs; the night danger tint a shade deeper | `src/design/tokens.test.ts`, `src/design/tokens.css` |
| The style guide shows the new notices, a long one that wraps, the key point and the loud card | `pages/Styleguide.tsx`, `strings/styleguide.en.ts` |
| A browser check of the notices at 360, 390 and 430 px, day and night, with pictures | `apps/web/e2e-demo/quiet-alerts.spec.ts` |

## 2. Why this way

### What the reference apps do

Devin asked us to look at how Apple Health and Headspace show a message inside a screen.

- **Apple.** Apple's design guide (Human Interface Guidelines, "Offering help") describes the inline tip that iOS apps, Health among them, use for a short message in the flow of a screen: a rounded panel on a soft background, a symbol on the leading side, and "one or two sentences". It warns against bloat and says to show a tip only when it helps. Apple's CareKit guide, written for health apps, adds two rules we already follow: "Always avoid using color as the only way to convey information", and keep branding "refined, unobtrusive". In the Health app itself a card's kind is said by a small symbol and a word at its top, not by a coloured edge. (That last point is from using the app, not from a published page.)
- **Headspace.** Headspace's design team describes its system as tokens for colour, spacing and an "even border radius", the same values on every component, with a real dark mode because people use the app at bedtime. Apple's own story on the app calls it "warm, friendly" with "simplicity at the surface". The message we took: one radius, few colours, nothing shouting.

Neither uses a thick coloured bar down one side. That bar is the default look of many web component kits and AI-generated screens, which is why it reads as "AI sloppy": it decorates instead of saying something.

### The choices

- **The word carries the meaning.** "Note:", "Done:" or "Problem:" in bold starts every alert, as before. The icon and tint only support it, so nothing rests on colour alone (WCAG 1.4.1).
- **Two tints, not three.** Notes and done messages share the calm sage tint and differ by icon and word. Problems get the soft red. The urgent red stays on When to call alone.
- **Small icon, outline weight.** A 20 px Phosphor icon (info, check-circle, warning-circle), the icon set Devin picked in the studio. Outline, so it is a quiet mark beside the word.
- **Sized to its words.** `width: fit-content; max-width: 100%`. A short note is as wide as its words; a long one wraps at the column. Devin: "we don't always need to take up the entire width."
- **One radius for notices: 16 px.** The studio's 21 px is for cards. On a one-line notice about 48 px tall, 21 px makes it nearly a capsule, the "pill" Devin did not like. 16 px is the control radius from the same scale, so the notice reads as a soft panel.
- **Flat, not lifted.** Soft depth (a shadow) is for cards. A notice sits in the page, so it has no shadow. The border stays, transparent, so Windows contrast themes still draw an edge.
- **The one loud place stays loud.** The When to call card keeps the danger tint and a thin red edge all round, and gains a filled red "!" mark (Phosphor's warning-circle, filled) before the heavy 22 px words. The mark is drawn in CSS because the page's security policy (`img-src 'self'`) blocks a picture written into the stylesheet, and `WhenToCall.tsx` is another branch's file.

## 3. Each change, old -> new

### The alert box (`styles.css`)

Old:

```css
.alert {
  display: flex;
  gap: var(--space-3);
  align-items: flex-start;
  padding: var(--space-3) var(--space-4);
  border: 1px solid var(--color-border);
  border-left-width: 0.3125rem;
  border-radius: var(--radius-1);
  background: var(--color-info-bg);
  color: var(--color-text);
}
.alert--success {
  background: var(--color-success-bg);
  border-color: var(--color-success);
}
.alert--error {
  background: var(--color-danger-bg);
  border-color: var(--color-danger);
}
.alert__icon {
  flex: none;
  width: 1.5rem;
  height: 1.5rem;
  margin-top: 0.125rem;
}
```

New:

```css
.alert {
  display: flex;
  gap: var(--space-3);
  align-items: flex-start;
  width: fit-content;
  max-width: 100%;
  padding: var(--space-3) var(--space-4);
  border: 1px solid transparent;
  border-radius: var(--radius-1);
  background: var(--color-info-bg);
  color: var(--color-text);
}
.alert--error {
  background: var(--color-danger-bg);
}
.alert__icon {
  flex: none;
  width: 1.25rem;
  height: 1.25rem;
  margin-top: 0.125rem;
  color: var(--color-primary);
}
.alert--success .alert__icon {
  color: var(--color-success);
}
.alert--error .alert__icon,
.alert--error .alert__label {
  color: var(--color-danger);
}
```

Why the `margin-top: 0.125rem`: the text line is 1.5rem tall (16 px at 1.5 line height); a 1.25rem icon with 0.125rem above it sits centred on the first line, and stays there when the text wraps.

### The icons (`Alert.tsx`)

Old: three filled Material-style paths on a 24 by 24 grid.

New: Phosphor's regular `info`, `check-circle` and `warning-circle` on Phosphor's 256 by 256 grid, copied from `@phosphor-icons/core` 2.1.1 (the same package and licence already credited for `Icon.tsx`):

```tsx
<svg className="alert__icon" viewBox="0 0 256 256" aria-hidden="true" focusable="false">
  <path d={icons[kind]} fill="currentColor" />
</svg>
```

`Icon.tsx` belongs to another branch, so the three paths live in `Alert.tsx` with the licence line at its top.

### The `live` comment (`Alert.tsx`)

Old: the comment said `live={false}` was only for an alert inside an always-present live region. The privacy notice also used it for a note that is there from the start, and the comment for `kind` sat above `children`.

New: `kind` has its own comment, and `live` lists both cases where `false` is right: inside an always-present live region, or part of the screen from the start.

### The When to call card (`styles.css`)

Old:

```css
.card:has(.emergency-line) {
  background: var(--color-danger-bg);
  border: 1px solid var(--color-danger);
  border-left: 0.5rem solid var(--color-urgent);
  box-shadow: none;
}
```

New:

```css
.card:has(.emergency-line) {
  background: var(--color-danger-bg);
  border: 1px solid var(--color-danger);
  box-shadow: none;
}
.emergency-line {
  overflow-wrap: break-word;
  /* size, weight and colour as before */
}
.emergency-line::before {
  content: "!";
  content: "!" / "";
  float: left;
  margin-right: var(--space-3);
  display: grid;
  place-items: center;
  width: 1.65rem;
  height: 1.65rem;
  border: 1px solid transparent;
  border-radius: 50%;
  background: var(--color-urgent);
  color: var(--color-on-urgent);
  font-size: var(--font-size-lead);
  font-weight: 900;
  line-height: 1;
}
```

**Why a float, not a flex row.** The first version put the mark and the sentence in a flex row. CI's 200% text check on a 320 px phone failed: the sentence column got narrower by the mark's width, and "breathing" no longer fit, so it stuck out of the card by 4 px. A flex row cannot move one word under the mark. A float can: lines beside it are shortened, and a word that does not fit drops to the next line, under the mark, where the full width is free. `overflow-wrap: break-word` is the last resort for a word wider than the whole card.

`content: "!" / ""` is CSS's way to give generated content empty alt text, so a screen reader reads the sentence, not "exclamation mark". A browser that does not know the slash form keeps the line above it. The mark is 1.65rem, one heading line (1.375rem at 1.2 line height), so it lines up with the first line of the sentence.

### A lesson's key point (`styles.css`)

Old:

```css
.lesson-body p:first-child {
  padding: var(--space-4);
  border-left: 0.375rem solid var(--color-primary);
  background: var(--color-surface);
  border-radius: 0 var(--radius-1) var(--radius-1) 0;
  box-shadow: var(--shadow-1);
  font-weight: 700;
}
```

New (after the second review, see the last step):

```css
.lesson-body p:first-child {
  padding: var(--space-4);
  border: 1px solid transparent;
  border-radius: var(--radius-1);
  background: var(--color-info-bg);
  box-shadow: var(--shadow-1);
  font-weight: 700;
}
```

### The night danger tint (`tokens.css`)

Old: `--color-danger-bg: #39251f;` New: `--color-danger-bg: #36221c;`

The new test "urgent red on the danger tint is at least 3:1" failed at night (2.98). The old stripe had the same problem and no test. One shade deeper gives 3.10, and every text pair on that tint gets slightly better.

### The guard (`no-side-stripes.test.ts`)

It reads every stylesheet under `src/` (through the same `rules()` reader as `styles.test.ts`) and every non-test `.ts`/`.tsx` file, and fails on:

- a side border, left or right, physical or logical, with a width: `border-left`, `border-right`, `border-inline-start`, `border-inline-end` and their `-width` forms;
- a `border-width` or `border-inline-width` whose two sides differ, or a full `border` with one side then set to zero (what is left is a stripe on the other side);
- a `box-shadow` layer that is a hard bar on one side: a sideways offset, no vertical offset, and a blur of 2 px or less, or smaller than the offset. Custom properties named `--*shadow*` are read the same way, so a stripe cannot hide in a token;
- a `::before`/`::after` drawn as a thin, full-height painted bar: narrow (12 px or less, 5% or less, or a `var()`/`calc()` width), made tall by `height`/`block-size: 100%`, `top` plus `bottom`, `inset-block`, or an `inset` whose top and bottom are set (`inset: 0 auto 0 0`);
- a side border in an inline style (`borderLeft`, `borderRight`, ...) or a CSS string (the review pack).

**Unknown means not zero.** A width or offset written with `var()` or `calc()` counts as not zero unless it is plainly zero (`calc(0px)`). The test cannot know what a variable holds, and a guard has to assume the worst. In a shadow with no plain colour, a `var()` at either end could be the colour or a length, so the test tries each reading and fails if any of them is a bar.

One selector is allowed, with its reason written next to it: the journey trail between lesson rows, a dotted line in the gap between two boxes, not an edge on one. A second test fails if that selector disappears, so the allow-list cannot go stale. A third test feeds the checker 26 known stripes and 13 look-alikes that are fine (a counter badge, a full border, an outer shadow, a soft sideways glow, a full-size overlay, the studio's shadow tokens), so a pass means the checker works.

**What the first version missed (review round).** An independent review found four gaps. The first version only counted widths written as plain numbers, only read shadow offsets written as plain numbers, only called a pseudo-element tall for `top` plus `bottom` or `inset: 0`, and never looked at the right side.

Old (width check):

```ts
const isNonZero = (word: string) =>
  ["thin", "medium", "thick"].includes(word) || (isLength(word) && parseFloat(word) !== 0);
```

New:

```ts
/** True unless the word is plainly a zero length. An unknown word (inherit, a var) counts. */
const notZero = (word: string | undefined) => word !== undefined && !size(word)?.zero;
```

Old (shadow check: a blur of 1 px, or a `var()` offset, slipped through):

```ts
const lengths = words(layer).filter(isLength);
const [x = "0", y = "0", blur = "0"] = lengths;
if (isNonZero(x) && !isNonZero(y) && !isNonZero(blur)) return `${prop}: ${layer}`;
```

New (`shadowBar`, in short):

```ts
const [x, y, blur = { zero: true, px: 0 }] = lengths.map((w) => size(w) ?? { zero: false, px: null });
if (!x || !y || x.zero || !y.zero) return false;
const soft = blur.px !== null && blur.px > 2 && x.px !== null && blur.px >= x.px;
return !soft;
```

Old (sides): only `border-left` and `border-inline-start`. New: `border-right` and `border-inline-end` too, and `border-width` fails when either side differs.

Each gap is now a line in the self-check (`.i` to `.z`). Run against the first version, the self-check named 16 of the 26 it now catches as missed. Run against the new version, it catches all 26.

**Proved to fail.** With the old `border-left-width: 0.3125rem` put back on `.alert`, the test failed and named it. With `main`'s whole `styles.css`, it named all three stripes. With `main`'s review pack, it named the gap row. In the review round, with `border-inline-end-width: var(--border-width)` and `box-shadow: inset var(--space-1) 0 1px red` on `.alert--error`, and an `inset: 0 auto 0 0` bar of `var(--space-1)` on `.update-notice::before`, it named all three; with them removed it passes.

The browser check (`e2e-demo/quiet-alerts.spec.ts`) uses the same "hard" rule for shadows and now looks at `::after` as well as `::before`.

### Notices as soft panels (`tokens.css`, `styles.css`)

The review found that by day the notice tints were almost the oat page itself: 1.07 to 1 for notes, 1.06 for the done message, 1.01 for problems. The word and the icon carry the meaning, so WCAG was met, but a problem notice looked like loose text. Two small changes, both from the studio's picks (soft depth, no border stripe):

Old:

```css
--color-info-bg: #e2ece4;
--color-success-bg: #e3eedc;
--color-danger-bg: #f9eded;
```

New:

```css
--color-info-bg: #dae7dd;    /* 1.13 to 1 on oat */
--color-success-bg: #dbe9d3; /* 1.12 */
--color-danger-bg: #f4dfda;  /* 1.13 */
```

And `.alert`, `.update-notice` and `.done-note` get the cards' resting shadow, `box-shadow: var(--shadow-1);`, so each sits on the page as a soft panel. The shadow has no sideways offset, so the guard is happy with it.

Text on the new tints by day: body text 11.63 (note), 11.74 (done), 11.60 (problem); the sage icon and links 4.80 on the note tint; the done green 5.06 on its tint; the problem red 6.37 and the urgent "!" mark 5.14 on the problem tint; muted text 4.98 on the problem tint. Night is unchanged (its tints were already 1.20 to 1.27 to 1 on the night page). `tokens.test.ts` checks every one of these pairs at 4.5:1 (3:1 for the mark).

### Second review round: the key point and four more stripe shapes

A second reviewer found the key point had the same problem the notices had: it sat on the oat page in `--color-teal-soft`, 1.08 to 1 by day, with no shadow, so it all but vanished.

Old:

```css
  background: var(--color-teal-soft);
  font-weight: 700;
```

New:

```css
  background: var(--color-info-bg);
  box-shadow: var(--shadow-1);
  font-weight: 700;
```

The notices' tint is 1.13 to 1 on oat, and the cards' resting shadow gives the panel an edge even where a tint is hard to see. Text on it: body text 11.63 by day and 12.61 at night, muted text 5.00 and 6.65, links 4.80 and 7.18.

The root cause was that nothing checked a panel's tint against the page, so `tokens.test.ts` gets two new checks:

- each notice tint (`--color-info-bg`, `--color-success-bg`, `--color-danger-bg`) is at least 1.1 to 1 against `--color-bg`, day and night (not a WCAG number; it is the floor the deeper tints were set to);
- `.alert`, `.update-notice` and the key point each use one of those tints and `var(--shadow-1)`, so a panel cannot slip back to a paler tint without a test failing.

It also adds the pair muted text on `--color-info-bg`, the one text pair on the key point not yet checked.

The reviewer also listed stripe shapes the guard did not know. None is in the app's CSS today; each is now a self-check case, so the guard is shown to catch it:

| Shape | Example the guard now fails on |
|---|---|
| A hard-stop gradient at one side | `linear-gradient(to right, red 4px, transparent 4px)`, also `calc(100% - 4px)` stops, `red 0 0.25rem`, a later stop at `0`, and 3% or 97% |
| A sideways drop shadow | `filter: drop-shadow(-4px 0 0 red)` |
| An inset shadow with a tiny vertical offset | `box-shadow: inset 4px 1px 0 red` (the vertical offset is smaller than the sideways one) |
| A pseudo-element bar not quite full height | `::before { height: calc(100% - 1rem); width: 4px; background: red; }`, or `height: 90%` |

Old (a shadow layer counted as a bar only with no vertical offset at all):

```ts
if (!x || !y || x.zero || !y.zero) return false;
```

New:

```ts
if (!x || !y || x.zero) return false;
const sideways =
  y.zero || (x.px !== null && y.px !== null && Math.abs(y.px) < Math.abs(x.px));
if (!sideways) return false;
```

And the same reading is applied to each `drop-shadow()` inside a `filter`, each `linear-gradient()` that runs across the box is read stop by stop, and a pseudo-element's height counts as full at 80% or more or `calc(100% - x)`. Shapes that must still pass (a retro `2px 2px 0` shadow, a soft drop shadow, a top-to-bottom gradient, a 50% split) are in the "good" list.

**Known gap.** A pseudo-element with no height of its own, stretched by a flex or grid parent, cannot be seen from the stylesheet text. The browser check covers it on the screens it visits: it now measures each `::before` and `::after` as drawn, whatever its `position`, counts a background image as paint, and reads `drop-shadow()` and small vertical offsets the same way the unit test does. It also checks the key point's tint is `--color-info-bg` and that it has a shadow.

## 4. How to build it yourself

1. Find every stripe: `grep -nE "border-left|border-inline-start|inset" apps/web/src/**/*.css`, and look at each `::before` and `::after`.
2. For each one, decide what it was saying. A notice's stripe said "this is a notice": the tint and the word already say that, so delete it. The emergency stripe said "this is urgent": replace it with a mark that says so more clearly.
3. Write the guard test before deleting the last stripe, and watch it fail on the stripes still there. Then delete them and watch it pass.
4. Run the contrast tests; add a pair for each new colour on a new background.
5. Open the style guide (`pnpm --filter @tummy/web dev`, then `/styleguide`) in day and night.

## 5. How to run the checks

```sh
cd apps/web
npx vitest run src/no-side-stripes.test.ts src/design/tokens.test.ts src/components/Alert.test.tsx
# from the repo root
pnpm lint && pnpm --filter @tummy/web typecheck && pnpm build:demo
# browser check and pictures (CI runs it; locally needs a Chromium)
pnpm test:e2e:demo -- quiet-alerts
```

The pictures land in `apps/web/tour-shots/quiet-alerts-<width>-<theme>-<screen>.png`; CI keeps them in the "screen-tour" artifact.

## 6. Words to know

| Word | Meaning |
|---|---|
| Side stripe | A thick coloured bar down one edge of a box, used as decoration |
| `fit-content` | A width that is as wide as the content, but never wider than the space it is in |
| Generated content | Text or shapes CSS adds with `::before` or `::after`, not in the HTML |
| Allow-list | A short list of named exceptions a check lets through, each with its reason |

Sources: Apple Human Interface Guidelines, "Offering help" (https://developer.apple.com/design/human-interface-guidelines/offering-help) and "CareKit" (https://developer.apple.com/design/human-interface-guidelines/carekit); Figma customer story, "Building a design system that breathes with Headspace" (https://www.figma.com/customers/building-a-design-system-that-breathes-with-headspace/); Apple Developer, "Behind the Design: Headspace" (https://developer.apple.com/news/?id=fkfnhq8u).

Written with AI assistance; awaiting review by Devin Ferrell.

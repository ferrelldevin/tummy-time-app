# The "Baby crying?" coach gets the studio's look

The design pass gave Home, the guided lessons and the timer the studio's look (chapters 30 and 31), but the "Baby crying? Try this" coach kept its first, plain styling: one lilac box, a step line, a flat white disc for breathing and a list of bordered rows. Devin's note: it "doesn't look like it got any love." This chapter gives it the same building blocks as the rest of the app. Every step and every word stays the same.

**Where this stands.** Look only. No words, routes, stored fields or medical wording changed. The draft labels and the "When to call" link are still on every step.

## 1. What was built

| Change | Where |
|---|---|
| The guided lesson's step header: "Step 1 of 3" and three progress dots, above the coach | `apps/web/src/pages/BabyCrying.tsx` (reuses `components/Dots.tsx` and the `.guided-progress` styles) |
| The coach sits in one card (`--color-surface`: white by day, deep green at night) with the soft shadow, instead of a lilac box | same file, `apps/web/src/styles.css` |
| The breathing guide: a well (`--color-teal-soft` by day, `--color-surface-sunk` at night), a `--color-surface` circle with two soft sage halos, the word inside, and three breath dots under it | same two files |
| A still cue for reduced motion: a thick ring on "Breathe in", a thin one on "Breathe out" | `styles.css` |
| A real edge on the circle in Windows contrast themes | `styles.css` |
| Idea rows: a peach number badge, bolder words, an arrow that says "this takes you on" | same two files |
| The picked idea shown again with its number, in a peach note | same two files |
| "Better" gets a check icon; "Short tries still count" becomes a sage note with a heart | same two files |
| Tests for all of the above, plus axe on every step | `apps/web/src/pages/BabyCrying.test.tsx` |

## 2. Why this way

**Reuse, don't invent.** The coach is three steps, like a short guided lesson, so it uses the lesson's step header (`.guided-progress` with `Dots`) rather than its own "eyebrow" line. The card is the app's `soft-card`. The icons are the Phosphor ones already in `Icon.tsx` (wind, check, heart, arrow). The breath counter is the same `Dots` component again. No new component, no new icon, no new color.

**The breathing guide is a picture, not the instruction.** The words "First, breathe with me" and "Take three slow breaths" stay above it, and the one status line under it still tells a screen reader "Breath 1 of 3. Breathe in" as the breaths go. The whole guide is `aria-hidden`, so a screen reader does not read the word twice, and it holds nothing to tap.

**Calm motion, and none when the phone asks for none.** With motion allowed, the circle grows over 4 seconds on "in" and shrinks over 4 seconds on "out" (CSS `transition`, inside `@media (prefers-reduced-motion: no-preference)`). That is far slower than the 3 flashes a second WCAG warns about. With reduced motion the circle stays its size, and a ring inside it turns thick on "in" and thin on "out", once every 4 seconds, with no fade.

**Colors that already pass.** Every text color here is a pair `tokens.test.ts` already checks in both themes: `--color-primary` on `--color-surface` (the word in the circle), terracotta on peach (an idea's number), ink on white and on peach, sage on the sage tint. The new test checks those six pairs again by name, so a later token change that breaks the coach says so.

**Big enough to tap.** Idea rows stay at least 3.5rem (56 px) tall; the buttons use the app's 45 px minimum.

**Small.** CSS plus a few lines of JSX: first-load JS went from 148.1 to 148.4 KB gzipped (budget 150 KB).

## 3. Each change, old -> new

Step header (`BabyCrying.tsx`):

```tsx
// old
<div className="coach soft-card soft-card--lilac">
  <p className="eyebrow">{fill(t.stepLabel, { n: number, total: 3 })}</p>

// new
<div className="guided-progress">
  <p className="guided-progress__text">{fill(t.stepLabel, { n: number, total: 3 })}</p>
  <Dots done={number - 1} total={3} />
</div>
<div className="coach soft-card">
```

Breathing guide (`BabyCrying.tsx`):

```tsx
// old
<div className="breathe__circle breathe__circle--in" aria-hidden="true">
  <span className="breathe__word">{half === 0 ? "" : label}</span>
</div>

// new
<div className="breathe__stage" aria-hidden="true">
  <div className="breathe__circle breathe__circle--in">
    {half === 0 ? <Icon name="wind" size={40} /> : null}
    {finished ? <Icon name="check" size={32} /> : null}
    {half === 0 ? null : <span className="breathe__word">{label}</span>}
  </div>
  <Dots done={breathsDone(half)} total={BREATHS} />
</div>
```

`breathsDone(half)` turns the half-breath count into breaths finished: 0 until the second breath starts, then 1, 2, and 3 at the end.

Reduced motion (`styles.css`, new block):

```css
@media (prefers-reduced-motion: reduce) {
  .breathe__circle--in {
    box-shadow: inset 0 0 0 0.375rem var(--color-primary) /* + halos and shadow */;
  }
  .breathe__circle--out {
    box-shadow: inset 0 0 0 0.125rem var(--color-primary) /* + halos and shadow */;
  }
}
```

Idea row (`BabyCrying.tsx`):

```tsx
// old
<span className="idea__num" aria-hidden="true">{i + 1}</span>
<span>{idea}</span>

// new
<span className="idea__num" aria-hidden="true">{i + 1}</span>
<span className="idea__text">{idea}</span>
<Icon name="arrowRight" />
```

The `.idea__num` badge moved from lilac to the accent's peach tint with terracotta numbers, the same small-mark rule the rest of the app uses.

### Review fix: the halo covered the breath dots

An independent review measured the guide on "Breathe in". The circle grows to 1.18 times its size, and its outer halo (a 2rem `box-shadow` spread) grows with it. Together they paint about 51 px below the circle's own box. The dots started only 36 px below it, so the halo covered them, and the hollow dots' edge fell under the 3:1 contrast that non-text marks need.

Root cause: the room around the circle was a fixed spacing token, picked by eye, and had no link to the halo or the grow scale. Changing either one could break it again. The fix puts the size, the halo and the grow scale in custom properties, and works out the room from them with `calc()`.

How far the circle paints past its box on "Breathe in":

```text
reach = halo x grow + size x (grow - 1) / 2
      = 32 px x 1.18 + 152 px x 0.09  =  about 51.4 px
```

`styles.css`, the well:

```css
/* old */
.breathe__stage {
  padding: var(--space-7) var(--space-4) var(--space-5);
}

/* new */
.breathe__stage {
  --breathe-size: min(9.5rem, 58%);
  --breathe-halo: 2rem;
  --breathe-grow: 1.18;
  --breathe-shrink: 0.86;
  --breathe-reach: calc(
    var(--breathe-halo) * var(--breathe-grow) + var(--breathe-size) * (var(--breathe-grow) - 1) / 2
  );
  padding: var(--space-5) var(--space-4);
}
```

The circle:

```css
/* old */
width: min(9.5rem, 58%);
margin-block: var(--space-5);
box-shadow:
  0 0 0 1rem color-mix(in srgb, var(--color-primary) 16%, transparent),
  0 0 0 2rem color-mix(in srgb, var(--color-primary) 8%, transparent),
  var(--shadow-2);

/* new */
width: var(--breathe-size);
margin-block: var(--breathe-reach);
box-shadow:
  0 0 0 calc(var(--breathe-halo) / 2) color-mix(in srgb, var(--color-primary) 16%, transparent),
  0 0 0 var(--breathe-halo) color-mix(in srgb, var(--color-primary) 8%, transparent),
  var(--shadow-2);
```

The grow and shrink (inside the motion media query), and the same halo values in the reduced-motion rules:

```css
/* old */
.breathe__circle--in { transform: scale(1.18); }
.breathe__circle--out { transform: scale(0.86); }

/* new */
.breathe__circle--in { transform: scale(var(--breathe-grow)); }
.breathe__circle--out { transform: scale(var(--breathe-shrink)); }
```

Why the `58%` is safe inside the margin: a grid item's percentage margins and its percentage width both resolve against the width of its grid area. So `--breathe-size` means the same length in `width` and in `margin-block`, on a narrow phone as on a wide one.

The finished circle had a class, `breathe__circle--done`, with no style. It now settles back to its own size and fills with `--color-primary`, like a finished breath dot, with the check and "Done" in `--color-on-primary` (white by day, near-black at night):

```css
/* old: no rule */

/* new */
.breathe__circle--done {
  background: var(--color-primary);
  color: var(--color-on-primary);
}
```

Two new checks guard it:

- `BabyCrying.test.tsx` reads `styles.css` as text. It works out the circle's size, its widest halo and the grow scale from what the CSS paints, then checks the room kept around the circle is at least the reach, for every circle rule, reduced-motion rules included. It also checks that the well clips (`overflow: clip`). Put the old `margin-block: var(--space-5)` back and it fails with "expected 18 to be greater than or equal to 51.44". "Done" in `--color-on-primary` on `--color-primary` also joined the contrast checks, day and night.
- `e2e-demo/demo.spec.ts` watches every frame of the first "Breathe in" in a real browser. It checks that the grown halo never comes closer than 0 px to the dots or to the top of the well.

### Second review: 200% text, reduced motion, and the circle at night

An independent review found one real problem and three small ones.

**The circle shrank under the word at 200% text.** The size was `min(9.5rem, 58%)`. At 200% text the rem cap doubles but the well does not get wider, so the 58% won: about 124 px on a 360 px phone. The word "Breathe" in Nunito 800 at the heading size is about 4.5rem wide, 5.2rem with its padding (measured from the font file), so it did not fit, and `overflow-wrap: anywhere` let the browser cut it mid-word. The root cause is a size with no floor. The fix gives it one, in rem so it grows with the text, and lets lines break only between words:

```css
/* old */
--breathe-size: min(9.5rem, 58%);

.breathe__word {
  overflow-wrap: anywhere;
}

/* new */
--breathe-size: max(min(9.5rem, 58%), 5.5rem);

.breathe__word {
  overflow-wrap: normal;
  hyphens: none;
}
```

`max(min(a, b), c)` reads "b, but no more than a and no less than c". The room kept around the circle (`--breathe-reach`) is worked out from `--breathe-size`, so the floor carries into it with no other change.

**Reduced motion: no size change at all.** The grow and shrink only ever ran inside `prefers-reduced-motion: no-preference`, but the room around the circle was still kept for a grow that never came. Now both scales are 1 when the phone asks for less motion, so nothing can change the circle's size and the room shrinks to just the halo:

```css
/* old: no rule */

/* new, inside @media (prefers-reduced-motion: reduce) */
.breathe__stage {
  --breathe-grow: 1;
  --breathe-shrink: 1;
}
```

**Corners no rounder than the card.** The coach card uses the studio's 21 px radius, but the well inside it used 28 px. An inner corner should never be rounder than the one around it, or the gap between them looks pinched at the corners. The closing picture had the same 28 px. Both now use 16 px, the same as the idea rows in the same card:

```css
/* old */
.breathe__stage { border-radius: var(--radius-3); }       /* 28 px */
.coach__end .illustration { border-radius: var(--radius-3); }

/* new */
.breathe__stage { border-radius: var(--radius-1); }       /* 16 px */
.coach__end .illustration { border-radius: var(--radius-1); }
```

**The circle sank at night.** By day the circle (`--color-surface`, white) sits on a light sage well, so it reads as raised. At night `--color-surface` is the card's own deep green and the sage tint is lighter than that, so the circle looked pressed in. The night well now uses the sunken color, which the token file describes as "a sunken well". No new color:

```css
/* old: no rule */

/* new */
@media (prefers-color-scheme: dark) {
  .breathe__stage {
    background: var(--color-surface-sunk);
  }
}
```

New checks, each shown to fail on the old CSS first:

- `BabyCrying.test.tsx`: the size has a floor of at least 5.5rem; the word breaks only between words with no hyphen; with reduced motion both scales are 1; the well and the closing picture are no rounder than the card; and in both themes the circle is lighter than its well.
- `e2e-demo/demo.spec.ts`: at 200% text, at 360, 390 and 430 px, on "Breathe in" and on "Breathe out", the circle is at least 5.5rem wide, "Breathe" sits on one line, the word stays inside the circle, and nothing sticks out sideways. The reduced-motion test now also checks that the circle's painted width equals its own width on both halves and that both scales read 1.

## 4. How to build it yourself

1. Read `docs/design/README.md` and look at `/styleguide` (`pnpm dev`) to see the pieces that exist.
2. Find the screen that is closest (here, a guided lesson) and copy its structure, not its code.
3. Put every animation inside `@media (prefers-reduced-motion: no-preference)`, and decide what the still version shows.
4. Hide pictures that repeat the words with `aria-hidden="true"`.
5. Write a test that reads `styles.css` as text for what jsdom cannot draw (media queries, sizes).

## 5. How to run and check it

Runs in: a terminal (Git Bash, macOS or Linux), in the repo folder

```bash
pnpm install --frozen-lockfile && pnpm build:shared
cd apps/web && npx vitest run src/pages/BabyCrying.test.tsx && cd ../..
# the real-browser halo, 200% text and reduced-motion checks run in CI with the demo tests (e2e-demo/demo.spec.ts)
pnpm lint && pnpm --filter @tummy/web typecheck && pnpm build:demo
pnpm dev
```

Open `/baby-crying` on a phone-sized window. Try it at 200% text (browser zoom or the phone's text size), in night mode, and with "reduce motion" turned on in the phone's or computer's settings: the circle should stay still and its ring should change instead.

## 6. Words to know

| Word | Meaning |
|---|---|
| `prefers-reduced-motion` | A phone or computer setting that asks apps to keep movement to a minimum |
| `aria-hidden` | Hides a part of the page from screen readers, for pictures that repeat the words |
| Live region | A part of the page a screen reader reads out when it changes (`role="status"`) |
| Forced colors | Windows contrast themes, which replace the app's colors and drop shadows |

Written with AI assistance. Waiting for review by Devin Ferrell.

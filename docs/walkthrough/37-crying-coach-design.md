# The "Baby crying?" coach gets the studio's look

The design pass gave Home, the guided lessons and the timer the studio's look (chapters 30 and 31), but the "Baby crying? Try this" coach kept its first, plain styling: one lilac box, a step line, a flat white disc for breathing and a list of bordered rows. Devin's note: it "doesn't look like it got any love." This chapter gives it the same building blocks as the rest of the app. Every step and every word stays the same.

**Where this stands.** Look only. No words, routes, stored fields or medical wording changed. The draft labels and the "When to call" link are still on every step.

## 1. What was built

| Change | Where |
|---|---|
| The guided lesson's step header: "Step 1 of 3" and three progress dots, above the coach | `apps/web/src/pages/BabyCrying.tsx` (reuses `components/Dots.tsx` and the `.guided-progress` styles) |
| The coach sits in one white card with the soft shadow, instead of a lilac box | same file, `apps/web/src/styles.css` |
| The breathing guide: a sage well, a white circle with two soft sage halos, the word inside, and three breath dots under it | same two files |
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

**Colors that already pass.** Every text color here is a pair `tokens.test.ts` already checks in both themes: sage on white (the word in the circle), terracotta on peach (an idea's number), ink on white and on peach, sage on the sage tint. The new test checks those six pairs again by name, so a later token change that breaks the coach says so.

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
pnpm lint && pnpm --filter @tummy/web typecheck && pnpm build:demo
pnpm dev
```

Open `/baby-crying` on a phone-sized window. Try it in night mode and with "reduce motion" turned on in the phone's or computer's settings: the circle should stay still and its ring should change instead.

## 6. Words to know

| Word | Meaning |
|---|---|
| `prefers-reduced-motion` | A phone or computer setting that asks apps to keep movement to a minimum |
| `aria-hidden` | Hides a part of the page from screen readers, for pictures that repeat the words |
| Live region | A part of the page a screen reader reads out when it changes (`role="status"`) |
| Forced colors | Windows contrast themes, which replace the app's colors and drop shadows |

Written with AI assistance. Waiting for review by Devin Ferrell.

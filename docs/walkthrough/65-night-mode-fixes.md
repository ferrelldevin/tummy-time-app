# Night mode: the turtle's box, and a guard for the date and time icons

A night-mode look at every screen found two things:

- **The turtle guide sits in a heavy brown box at night**, on every lesson's "Nice work" screen and on the start screen of lessons that use the turtle (lesson 1a).
- **On "Add a time", the calendar and clock icons in the Day and Start time boxes looked dark on dark.**

**Where this stands.** One new color token, one line in the drawing, and three new checks. Checked with unit tests, types, lint and formatting, and in a real Chrome at phone width, night and day. The turtle's night color is a taste call: three options are shown in the pull request, and the code uses the pick marked there.

## 1. What was built

| Item | Change | Where |
|---|---|---|
| Turtle tint | New token `--color-guide-bg`: the same peach as `--color-sun-soft` by day, the card tone (`#1b231f`) at night | `apps/web/src/design/tokens.css` |
| Turtle drawing | The guide scene paints its box with the new token instead of `--color-sun-soft` | `apps/web/src/components/Illustration.tsx` |
| Static check | `color-scheme` is light by day, dark at night, and set nowhere in `styles.css`; the guide's night tint is not the peach | `apps/web/src/design/tokens.test.ts` |
| Browser check | On "Add a time", the Day and Start time boxes report `color-scheme: dark` at night and `light` by day, with axe at night | `apps/web/e2e/log.spec.ts` |

## 2. Why this way

### The turtle: a token of its own, not a new peach

`--color-sun-soft` is used in nine places in `styles.css` (the Draft badge, cards and more) and behind four drawings. At night its value is a warm brown, `#3a2a20`. On a small badge that reads fine. Behind a whole drawing it becomes a big brown block on a green-black page, with a pale "window light" glow on top, which is the heavy box people saw.

Changing `--color-sun-soft` itself would have moved every badge and card that uses it. The drawing is the only thing that looked wrong, so it gets its own token. By day it holds the same peach, so nothing changes by day. A unit test keeps the day values equal.

The three night options tried, on the real "Nice work" screen:

| Option | Night tint | What it does |
|---|---|---|
| A (used) | Card tone `#1b231f` | The turtle sits in a frame the same tone as the cards around it. Calm, still framed |
| B | Soft green `#1f3128` | A little color, still in the app's green family |
| C | Page tone `#121815` | No box at all; the turtle floats on the page |

### The icons: what caused it

In a real Chrome, the icons on "Add a time" are already light at night, on today's demo and on the studio-look branch. The browser draws those icons itself, and picks light or dark from the CSS property `color-scheme`. `tokens.css` sets it to `dark` inside the night block, and form boxes inherit it.

The dark-on-dark pictures came from the trimmed-down Chromium build used to take the review pictures, which did not apply that setting to its built-in icons. So nothing in the app needed to change.

What could break it for real is a later rule that sets `color-scheme` on a box, or a night block that loses the line. Two checks now catch both:

1. A unit test reads `tokens.css` and `styles.css`: `color-scheme` is light by day, dark at night, and set nowhere else.
2. A browser test opens "Add a time" at night and asks the browser what `color-scheme` the two boxes use.

## 3. Each step, in order

1. Add the token by day, next to the other soft tints.

   Old:
   ```css
     --color-lilac-soft: #ede8f2;
   ```
   New:
   ```css
     --color-lilac-soft: #ede8f2;
     --color-guide-bg: #f9e6da;
   ```

2. Give it the card tone in the night block.

   Old:
   ```css
       --color-lilac-soft: #2a2638;
   ```
   New:
   ```css
       --color-lilac-soft: #2a2638;
       --color-guide-bg: #1b231f;
   ```

3. Point the turtle's box at it.

   Old:
   ```tsx
     guide: {
       bg: "var(--color-sun-soft)",
   ```
   New:
   ```tsx
     guide: {
       bg: "var(--color-guide-bg)",
   ```

4. Add the `color-scheme follows the theme` block to `tokens.test.ts` (three tests).
5. Add the test `night mode: the date and time boxes on Add a time take the night colors` to `e2e/log.spec.ts`.

## 4. Build it yourself

- Find a scene in `Illustration.tsx` with `bg: "var(--color-...)"`. Change it to a new token and add the token to both blocks of `tokens.css`.
- In a browser's developer tools, turn on dark mode (Rendering, "Emulate CSS prefers-color-scheme") and watch the box change. Pick the value whose box you stop noticing.
- Try the guard: add `color-scheme: light;` to `.field__input` in `styles.css` and run the unit test. It fails and names the rule.

## 5. How to run it

```bash
pnpm --filter @tummy/web exec vitest run src/design/tokens.test.ts
pnpm --filter @tummy/web test:e2e -- e2e/log.spec.ts -g "night mode"
```

Written with AI assistance and reviewed by Devin Ferrell.

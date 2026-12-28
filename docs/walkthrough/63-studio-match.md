# Every screen against the design studio: the small style gaps

The side-by-side check (HANDOFF step 6) compared each screen with the picks Devin saved in the design studio. Colors, font, the 21 px card corner, the soft shadow and the 32 px titles already matched. This change closes the small style gaps the check found. Layout and wording gaps are listed at the end for Devin to decide.

**Where this stands.** An offer for Devin, opened as a draft pull request. Looks only: no words, data, stored fields or server code changed. Checked with unit tests, types, lint, the build and the size check here; the browser tests, the screenshots on three phone sizes and the preview link come from CI.

## 1. What was built

| Change | Studio | Where |
|---|---|---|
| The 28 px corner is gone: the tab bar is a full capsule, and the timer panel, lesson pictures, photo frames and dialog use the 21 px card corner | No 28 px corner anywhere; the bar is a capsule | `styles.css` (every `--radius-3`) |
| Tab bar: 6 px padding, each tab at least 48 px tall and a capsule | Same | `styles.css` (`.bottom-bar ul`, `.bar-item`) |
| Space between a screen's parts: 9 px, not 18 px | Compact density, 9 px | `styles.css` (`.page > * + *`) |
| Next lesson card: the small "Your next lesson" line in sage, not clay; the soft shadow | Sage kicker, soft shadow | `styles.css` (`.next-card__kicker`, `.next-card--lesson`) |
| The current lesson dot has no ring | Peach capsule, no ring | `styles.css` (`.dots__dot--on`) |
| Home's When to call card: pale red fill, no shadow, a rounded-square tile with a filled phone | Same | `styles.css` (`.call-card`), `pages/Home.tsx` |
| Section headings ("Your lessons") at 19 px | About 19 px | `styles.css` (`.section-head > h2`) |
| Lesson pictures carry the soft shadow | Same | `styles.css` (`.lesson-hero`, `.sort__picture`) |
| A picked answer: a 9% sage wash on the card | Same | `styles.css` (`.choice--on`) |
| Timer panel: soft shadow; the time in weight 800 | Same | `styles.css` (`.timer-panel`) |
| Week chart: every bar in the sage primary color; today is marked by its bold sage label, not a clay bar | Sage bars, today's label in sage | `styles.css`, `design/tokens.css` (`--color-chart-bar`) |
| Log day headings in weight 800 | Same | `styles.css` (`.log-day > h2`) |
| "Lesson done" bar: the screen's width less 12 px each side, 12 by 14 px padding, a 28 px circle with a 16 px tick, weight 700, the studio's shadow; comes in over 0.35 s and stays about 2.4 s | Same timing; the studio slides it up from below, the app fades it in so it never covers the tab bar | `styles.css` (`.done-toast`), `components/DoneToast.tsx` |

## 2. Why this way

### The studio's rules, not guesses

The studio works out each shape from the card corner Devin picked (21 px): buttons and the toast are 0.75 of it, tags 8 px, the tab bar a capsule. Its compact density sets the space between sections at 9 px. Each change above copies the studio's own number.

### What was left alone on purpose

- **Night mode's sunken color.** The studio's night "surface 2" is lighter than a card; the app's sunken color is darker. Several parts (the breathing circle's well, chart rails) are drawn to sit below the card at night, and a test guards it, so this needs a design call, not a token swap.
- **The current tab's tint.** It stays the app's soft sage, which goes with the night choice above.
- **Text sizes under 16 px, 48 px buttons, the darker control borders.** The app keeps its 16 px text floor, the slimmer 40 px buttons Devin asked for, and borders dark enough for 3:1 contrast.
- **The tab bar's side gap.** The studio leaves 14 px; the app keeps 10 px, or "When to call" would wrap on a 360 px phone.

### Checked by tests

The existing style and contrast tests still pass: the chart bar is at least 3:1 on the card, the page and its rail, and the current tab's ring shows on the bar and the pill.

## 3. Each step, old -> new

All in `apps/web/src/styles.css` unless named.

1. Tab bar and tabs become capsules; tabs at least 48 px. At 200% text, where the bar wraps onto several rows, it keeps the card corner so its round ends do not cut into the corner tabs.
   ```css
   /* old */ .bottom-bar ul { padding: 5px; border-radius: var(--radius-3); }
   /* new */ .bottom-bar ul { padding: 6px; border-radius: var(--radius-pill); }
   /* old */ .bar-item { min-height: var(--target-min); border-radius: var(--radius-2); }
   /* new */ .bar-item { min-height: max(3rem, var(--target-min)); border-radius: var(--radius-pill); }
   /* new, inside @container bottom-bar (max-width: 18rem) */
   .bottom-bar ul { border-radius: var(--radius-2); }  .bar-item { border-radius: var(--radius-1); }
   ```
2. Every other `--radius-3` (timer panel, lesson pictures, photo frames, dialog):
   ```css
   /* old */ border-radius: var(--radius-3);
   /* new */ border-radius: var(--radius-2);
   ```
3. Space between a screen's parts, and a heading kept close to its own content:
   ```css
   /* old */ .page > * + * { margin-top: var(--space-5); }
   /* new */ .page > * + * { margin-top: var(--space-3); }
   /* new */ .section-head + *, .stack > h2:first-child + * { margin-top: var(--space-2); }
   ```
4. Next lesson card:
   ```css
   /* old */ .next-card__kicker { color: var(--color-accent); }   .next-card--lesson { box-shadow: var(--shadow-2); }
   /* new */ .next-card__kicker { color: var(--color-link); }     .next-card--lesson { box-shadow: var(--shadow-1); }
   ```
5. Current lesson dot:
   ```css
   /* old */ .dots__dot--on { box-shadow: inset 0 0 0 1.5px var(--color-accent); }
   /* new */ .dots__dot--on { box-shadow: none; }
   ```
6. When to call card (and `<Icon name="phone" filled />` in `pages/Home.tsx`):
   ```css
   /* old */ .call-card { background: var(--color-surface); box-shadow: var(--shadow-1); }
   /* new */ .call-card { background: var(--color-danger-bg); box-shadow: none; }
   /* new */ .call-card__icon { border-radius: 12px; }
   ```
7. Section heads, log day heads, timer:
   ```css
   /* old */ .section-head > h2 { margin: 0; }            /* new */ add font-size: var(--font-size-h3);
   /* old */ .log-day > h2 { font-weight: 600; }          /* new */ font-weight: 800;
   /* old */ .timer-panel { box-shadow: var(--shadow-2); } /* new */ box-shadow: var(--shadow-1);
   /* old */ .timer-panel__time { font-weight: 700; }     /* new */ font-weight: 800;
   ```
8. Lesson pictures and a picked answer:
   ```css
   /* new */ .lesson-hero, .sort__picture { box-shadow: var(--shadow-1); }
   /* old */ .choice--on { background: var(--color-teal-soft); }
   /* new */ .choice--on { background: color-mix(in srgb, var(--color-primary) 9%, var(--color-surface)); }
   ```
9. Week chart (and `--color-chart-bar` in `design/tokens.css`: `#57836d` -> `#3d6b54` by day, `#6a9580` -> `#8cc4a5` at night):
   ```css
   /* old */ .week-chart__day--today .week-chart__bar { background: var(--color-accent); }
   /* new */ removed; .week-chart__day--today .week-chart__label { color: var(--color-link); }
   ```
10. "Lesson done" bar (and the tick `size={20}` -> `size={16}` in `components/DoneToast.tsx`). It keeps the studio's timing but fades in and grows from its own bottom edge, because a slide up from below would start on the tab bar, like the install card's entrance:
    ```css
    /* old */ max-width: min(24rem, calc(100vw - 2 * var(--space-4))); padding: var(--space-2) var(--space-4) var(--space-2) var(--space-2); font-weight: 800; box-shadow: var(--shadow-3); animation: done-toast 3.5s ease both;
    /* new */ width: min(var(--measure), calc(100vw - 24px)); padding: var(--space-4) 14px; font-weight: 700; box-shadow: 0 10px 30px -12px rgb(0 0 0 / 50%); animation: done-toast 3.1s cubic-bezier(0.2, 0, 0, 1) both;
    ```
11. A test in `styles.test.ts` fails if `var(--radius-3)` comes back, or if the tab bar or a tab stops being a capsule.

## 4. Build it yourself

1. Open the studio page and note the card corner and density picks (`docs/design/studio-picks.json`).
2. In `apps/web/src/styles.css`, search for `--radius-3` and change each one to `--radius-2`; give the bar `--radius-pill`.
3. Change `.page > * + *` to `margin-top: var(--space-3)`.
4. Make the other changes in the table, one at a time, and run the checks after each:
   ```bash
   # Git Bash or terminal, repo root
   pnpm build:shared
   cd apps/web && npx vitest run src
   ```

## 5. How to run it

```bash
# Git Bash or terminal, repo root
pnpm dev
```

Look at Home, a lesson (pick an answer, finish it for the "Lesson done" bar), the timer and the Log. The pull request's preview link and its screenshots on three phone sizes show the same.

## 6. Gaps left for Devin

These change layout or words, so they wait for his call:

1. Today on Home as one card with a progress ring, a big minutes number and a play button inside.
2. Your lessons as one card of 56 px rows with a status circle, instead of a card per lesson with a drawing and the trail.
3. A full-screen lesson: close button and a segment bar at the top, no tab bar, the title under the picture.
4. The timer face: a large ring, three round buttons, a "who is timing" chip and a tips card.
5. Log rows with a clock circle and an arrow; no Start and Add buttons above the week.
6. A subtitle and a round account button in the screen header.
7. Night mode's lighter "surface 2" (see above).
8. Wording: "Lesson 3 of 6", "When to call the care team" / "Signs that need help now", and the toast's second line "Nice work. The next one is ready."
9. The dot pop and confetti when a lesson is done, and arrows changed to carets.
10. An empty state with a large round icon and a Start button.

## Words used here

| Word | Meaning |
|---|---|
| Design studio | Devin's page where he picked the app's look; its saved picks are in `docs/design/studio-picks.json` |
| Density | How tight the spacing is; "compact" is the studio's tightest |
| Kicker | The small line above a card's title |

Written with AI assistance; Devin reviews it with the pull request.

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
| "Lesson done" bar: the screen's width less 12 px each side, 12 by 14 px padding, a 28 px circle with a 16 px tick, weight 700, the studio's shadow; slides up from below in 0.35 s and stays about 2.4 s | Same | `styles.css` (`.done-toast`), `components/DoneToast.tsx` |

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

## 3. Build it yourself

1. Open the studio page and note the card corner and density picks (`docs/design/studio-picks.json`).
2. In `apps/web/src/styles.css`, search for `--radius-3` and change each one to `--radius-2`; give the bar `--radius-pill`.
3. Change `.page > * + *` to `margin-top: var(--space-3)`.
4. Make the other changes in the table, one at a time, and run the checks after each:
   ```bash
   # Git Bash or terminal, repo root
   pnpm build:shared
   cd apps/web && npx vitest run src
   ```

## 4. How to run it

```bash
# Git Bash or terminal, repo root
pnpm dev
```

Look at Home, a lesson (pick an answer, finish it for the "Lesson done" bar), the timer and the Log. The pull request's preview link and its screenshots on three phone sizes show the same.

## 5. Gaps left for Devin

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

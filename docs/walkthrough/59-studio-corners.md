# Corners that match the design studio: buttons and labels off the pill

Buttons, the header's Sign in link, the "Lesson done" bar and the install page's switcher now have 16 px corners. Small labels (the Draft badge, chips, tags, the lesson's time label, the install key) have 8 px corners. Before, all of them were full pills.

**Where this stands.** An offer for Devin, opened as a draft pull request. Looks and tests only: no words, data, stored fields or server code changed. Checked with unit tests and lint here; the full browser tests, the demo screenshots on three phone sizes and the preview link come from CI.

## 1. What was built

| Change | Where |
|---|---|
| Buttons, the header link, the "Lesson done" bar and the install switcher use `--radius-1` (16 px) | `apps/web/src/styles.css` (`.btn`, `.app-header .app-header__link`, `.done-toast`, `.install-tabs`) |
| A tab inside the install switcher uses 16 px less the switcher's 4 px padding | `apps/web/src/styles.css` (`.install-tabs__tab`) |
| Small labels use `--radius-0` (8 px) | `apps/web/src/styles.css` (`.chip`, `.tag`, `.draft-badge`, `.lesson-hero__meta > span:first-child`, `.install-key`) |
| A test fails if any of these goes back to a pill | `apps/web/src/styles.test.ts` |
| The token comment and the design notes say where pills are still used | `apps/web/src/design/tokens.css`, `docs/design/README.md` |

## 2. Why this way

### The problem

The design check (run on Dec 24, internal report) compared every screen with the picks Devin saved in the design studio. Colors, font, card corners, spacing and Home's order matched. The biggest difference on screen was shape. The studio draws buttons as rounded rectangles: its code sets a button's corner to 0.75 times the card corner, and Devin's card corner is 21 px, so 16 px. Its "Basis" notes say capsules are kept for the floating tab bar, the current lesson dot and round icon buttons. The app used `--radius-pill` for all buttons and labels too.

### Why tokens, not new numbers

The scale already had the right steps: `--radius-0` is 8 px and `--radius-1` is 16 px. Using them keeps one scale for the whole app. If Devin later changes his card corner in the studio, the tokens are the one place to change.

### The corner inside a corner

The install page's switcher is a 16 px box with 4 px of padding, and the tab you are on sits inside it. If the inner tab also had 16 px corners, the gap between the two curves would look uneven. The rule is: inner corner = outer corner minus the padding, so `calc(var(--radius-1) - 0.25rem)`, 12 px.

### What stays a pill

The tab bar, the current lesson dot, round icon buttons (like a popover's close button), the checks beside lessons, the step dots and the progress bar. These are dots, circles or bars, where a pill is the natural shape.

### Test first

The new test reads `styles.css` as text (with the same small rule reader the other style tests use) and checks each selector's `border-radius`. It failed 10 times before the change and passes after it.

## 3. Build it yourself

1. Open `apps/web/src/design/tokens.css` and find the radius scale.
2. In `apps/web/src/styles.test.ts`, write a test that finds the rule for `.btn` and expects `border-radius: var(--radius-1)`. Run it and watch it fail:
   ```bash
   # Git Bash or terminal, repo root
   pnpm build:shared
   cd apps/web && npx vitest run src/styles.test.ts
   ```
3. In `apps/web/src/styles.css`, change `.btn`'s `border-radius` from `var(--radius-pill)` to `var(--radius-1)`. Run the test again; it passes.
4. Repeat for the other selectors in the table above.

## 4. How to run it

```bash
# Git Bash or terminal, repo root
pnpm dev
```

Open the app and look at Home, a lesson, the "Lesson done" bar (finish a lesson) and Install. Every pull request also gets a preview link (posted on the PR) and screenshots of every screen on three phone sizes in its CI run.

## Words used here

| Word | Meaning |
|---|---|
| Token | A named design value, like `--radius-1`, used instead of a raw number |
| Pill (capsule) | A shape whose ends are fully round |
| Design studio | Devin's page where he picked the app's look; its saved picks are in `docs/design/studio-picks.json` |

Written with AI assistance; Devin reviews it with the pull request.

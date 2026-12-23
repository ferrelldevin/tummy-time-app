# Review follow-ups: badge focus after a scroll, side-stripe guard gaps, a note on the Home class guard

Three small things that independent reviewers left as follow-ups when they passed earlier pull requests: the Draft badge's focus after a touch becomes a scroll (PR 89), gaps in the "no coloured side stripes" guard (PR 108), and a comment on what the Home class guard cannot see (PR 90). Each one is its own commit.

**Where this stands.** One behaviour change (focus), one test-only change (the guard) and one comment. No words on screen, no data, stored fields or server code changed. Checked with unit tests (with axe), lint, types, the build and the size check. Not checked on a real phone or in browser tests.

## 1. What was built

| Follow-up | Source (review summary) | Change | Where |
|---|---|---|---|
| Badge focus after a scroll | PR 89: "when a touch becomes a scroll the popover closes and focus goes to the page body. With `preventScroll` it could return to the badge with no jump" | A touch that turns into a scroll puts focus back on the badge without scrolling | `apps/web/src/components/DraftBadge.tsx`, `DraftBadge.test.tsx` |
| Side-stripe guard gaps | PR 108: "`min(100%,2rem)` is read as full height, and repeating gradients, border-image and odd gradient angles are not yet caught" | The guard reads `repeating-linear-gradient`, any angle unit (with or without a colour space), viewport heights, `min()`/`max()`/`clamp()` heights, and values marked `!important` | `apps/web/src/no-side-stripes.test.ts` |
| Home class guard comment | PR 90: "the class guard in `home-styles.test.ts` cannot see classes built in template strings ... a comment on that limit is a follow-up" | A comment on `bemClasses` | `apps/web/src/pages/home/home-styles.test.ts` |

## 2. Why this way

### Badge focus after a scroll

The Draft badge opens a small popover, and focus moves into it. A tap outside closes it. Because the popover is removed from the page when it closes, the focus it held has nowhere to go and lands on `<body>`. A keyboard or switch user would then start again from the top of the page. For a tap on plain page the badge already fixed this: it put focus back on itself.

A touch that turns into a scroll is different from a tap. The browser fires `pointerdown`, then `pointercancel` when the finger moves, and no `click`. Walkthrough 33 tells the history. First, `pointercancel` put focus on the badge with a plain `focus()`, which scrolls the badge into view. The header does not stick, so scrolling down the page pulled it back to the top. The fix then was to stop moving focus on `pointercancel` at all. That stopped the jump but left focus on `<body>` again.

The root cause of the jump was the plain `focus()`, not moving focus. `focus({ preventScroll: true })` moves focus without scrolling, and the badge already uses it for taps. So `pointercancel` now does the same: focus goes back on the badge, without scrolling. A scroll brings no focus change of its own after the finger lifts, so focus can be set at once.

This only happens when focus was inside the popover at the touch. If the popover was open but focus was outside it (for example on the badge itself), a scroll does nothing. A new test checks that, and it fails if the `focusWasInside` check is taken out of the code. (The first version of that test moved focus to a link first, which closed the popover before the touch, so it never reached the check. The branch's review caught it.)

### Side-stripe guard gaps

The guard is a unit test that reads every stylesheet as text and fails on anything that draws a coloured bar down one side of a box. Its self-check holds a list of bad CSS it must catch and a list of look-alikes it must let through. Three gaps were small and clear:

- **Repeating gradients.** The guard found gradients with a pattern that needs a non-letter, non-hyphen before `linear-gradient(`, so `repeating-linear-gradient(` was skipped. It now reads both. With a period of 100%, a repeating gradient is a single stripe.
- **Angles.** The guard knew ten spellings of "across the box" (`90deg`, `0.25turn` and so on). CSS also allows `grad` and `rad`, a `+` sign, numbers like `1e2`, angles past a full turn, and a colour space next to the direction (`in oklab 90deg`). It now takes off the colour space, turns any angle into degrees, takes off whole turns, and checks for 90 or 270. `450deg`, `+90deg`, `100grad`, `1e2grad`, `-0.25turn` and `1.5708rad` all count. Every unit gets 0.1 degree of slack, because a quarter turn cannot be written exactly in radians.
- **`min()`, `max()`, `clamp()` heights.** The guard took any of these starting with `100%` as full height, so `clamp(2rem, 100%, 100%)`, which is full height, was missed. The guard now works out what each function can come to: `min()` is full only if every choice could be, `max()` if any one could be, and `clamp(low, value, high)` like `max(low, min(value, high))`. A length inside could be the whole height of a short box, so it counts unless it is clearly small: 12 px (0.75rem) or less. So `min(100%, 0.5rem)` passes, but `min(100%, 2rem)`, `min(100%, 50rem)` and `min(100%, 100vh)` are caught. A viewport height (`vh`, `dvh`, `svh`, `lvh`) counts as full, alone or inside. A `var()` or a `calc()` the guard cannot size counts as full, because it could hold anything, and so does a length in a unit the guard does not read (`vmax`, `vmin`, `lh`, `cqh`, `pt`, `cm` and the like), so `min(100%, 10vmax)` is caught. A bare word such as `auto` is not. (A second review of this branch caught that unread units had slipped through.)

  The first version of this change went too far the other way: it let `min(100%, L)` through for any length, so `min(100%, 100vh)` on a 4 px bar was missed, which `main` caught. The branch's review caught that, and the 12 px line is the fix. The reviewer's original note had called `min(100%, 2rem)` a false hit; with the 12 px line it is caught again, on purpose, since 2 rem can be the full height of a small box.
- **`!important`.** It was left on the value, so `max(100%, 2rem) !important` or `width: 4px !important` could not be read. It is now taken off every value first.

Three more gaps are left and written in the test's header, because each needs a decision on where the line goes. The decisions are listed in section 5.

### Home class guard comment

The guard checks that every BEM class (`block__element`, `block--modifier`) in the Home source files has a rule in `styles.css`. It finds the classes by searching the file text. A class built in code, such as `` `lesson-row--${state}` ``, is not found at all, so a missing rule for it would not fail the test. No Home file builds a class that way today, so there is no false pass now. The comment says so, and says what to do if one starts to: write each name out in full so the check can see it.

## 3. The steps, in order, old -> new

1. `DraftBadge.test.tsx`: old, "a tap outside that turns into a scroll (pointercancel) moves no focus". New, it expects focus on the badge, set with `{ preventScroll: true }`, once. A second new test: with the popover open and focus on the badge (outside the panel), a touch then a scroll moves no focus. Run: the first test fails (focus is on `<body>`). The second fails if the `focusWasInside` check is removed.
2. `DraftBadge.tsx`: old, `pointercancel` called `stop`. New, it calls `scrolled`, which stops waiting and focuses the badge with `preventScroll`. The comments say why. Run: both tests pass.
3. `no-side-stripes.test.ts`: added 24 bad cases (`.ak` to `.bh`) and five look-alikes (`.v` to `.z`) to the self-check. Run on `main`'s guard: 15 bad cases are missed (`.ak` to `.ao`, `.as`, `.ax` to `.bf`: the repeating gradient, the new angle spellings, the `clamp()` and `max(50%, 100vh)` heights, the viewport heights and `height: 100% !important`), and the look-alike `.v` (`min(100%, 0.5rem)`) is a false hit. The `min(100%, ...)` and `max(100%, ...)` cases `.at` to `.aw`, `.bg` (`min(100%, 10vmax)`) and `.bh` (`min(100%, 3cm, 20lh)`) are caught on `main` and stay caught.
4. `no-side-stripes.test.ts`: old, `calls(v, "linear-gradient")` and a fixed `ACROSS` set. New, both gradient functions, and an `across()` function that takes off a colour space and reads any angle unit. Old, `fullHeight` matched a `100%` prefix. New, it counts viewport heights and reads `min()`, `max()` and `clamp()` for what they can come to, with the 12 px line. Each value has `!important` taken off before it is read. Run: all 60 bad cases caught, all 26 look-alikes pass, and the real stylesheets still have no stripes.
5. `home-styles.test.ts`: a comment on `bemClasses`. Nothing else changed.

## 4. Build it yourself, and run it

Run in a terminal in the repo folder:

```
pnpm install --frozen-lockfile
pnpm build:shared
pnpm --filter @tummy/web test
pnpm lint
pnpm typecheck
pnpm build
pnpm check:size
```

To try the focus change on a phone, run `pnpm --filter @tummy/web dev` and open the address it prints. Open the Draft badge, then put a finger on the page and scroll. With a screen reader or a connected keyboard, the next swipe or Tab should start from the badge, and the page should not jump back to the top.

## 5. Left for a decision

- **`border-image`.** Its slices and widths can paint one side only. Catching it means either reading its slice and width values or not allowing `border-image` at all without a reason on the allow-list. No stylesheet uses it today.
- **Near-across angles.** A gradient at 85 degrees with a hard stop near the edge draws a slightly slanted stripe. How far from 90 still counts as a stripe is a design call.
- **Diagonal hard shadows.** `box-shadow: 3px 2px 0 red` counts as a stripe today, because its sideways offset is the larger one. It draws a hard edge on the right and on the bottom. Whether that look is allowed is a design call.
- **`vb`, `vmin`, `vmax` heights on their own.** `height: 100vmax` with no `min()` around it is not caught, the same as on `main`. Heights in `vh`, `dvh`, `svh` and `lvh` on their own are caught.
- **Browser check.** Moving focus during a touch scroll on a real phone (Safari and Chrome) has not been tried. No browser test was written for it.

## Credits

No new libraries or assets.

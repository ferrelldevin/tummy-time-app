# A tighter Home: the lesson card first, two quick actions in one row

Home now opens with the lesson card ("Your next lesson" with Start lesson, or "Make it yours" before there is a plan). Right under it, "Start tummy time" and "Baby crying? Try this" sit side by side as two half-width tiles, each with its icon over its words. Before, the two were centered pills on two rows with a hint line under the second, and they sat above the lesson card.

**Where this stands.** Layout and tests only. No words changed, and no data, stored fields or server code. Checked with unit tests (with axe), lint, types, the demo build and the demo browser tests here; the full browser tests (which need the API and a database) run in CI.

## 1. What was built

| Change | Where |
|---|---|
| The lesson card is drawn first, and the two quick actions come right after it | `apps/web/src/pages/Home.tsx`, `apps/web/src/pages/home/order.ts` (`LEAD_AFTER`) |
| The two quick actions are tiles in a two-column grid that stacks at large text | `apps/web/src/styles.css` (`.home-lead`, `.home-tile`) |
| The Baby crying hint is kept for screen readers only | `apps/web/src/pages/Home.tsx` |
| Devin's decision is recorded where the design studio's picks are kept | `docs/design/studio-picks.json` ("departures") |
| The order test, the "top of Home" test, the size checks and the focus-order check follow the new layout | `home-order.test.tsx`, `home-styles.test.ts`, `e2e-demo/hero-size.spec.ts`, `e2e-demo/slim-buttons.spec.ts`, `e2e/home.spec.ts` |

## 2. Why this way

### The problem

Devin looked at Home on a phone and said the two pills were redesigned well, but the page did not use space well: the two actions took two rows, and the lesson to start should be at the top. Measured at 390 px wide, the old lead (Start pill, Baby crying pill, hint line and the gaps between them) took about 180 px of height. The new row takes about 80 px.

### Why tiles with the icon on top

Two pills side by side do not fit on a 360 px phone with their icons beside the words: "Start tummy time" with its clock is about 200 px wide on its own. Putting the icon above the words makes each tile narrow enough for half the row, and it is a pattern people know from quick-action tiles on phones. The tiles are at least 72 px tall (more when the words wrap to two lines), so the finger target is far above the 44 px minimum.

### Why a grid that stacks by itself

`grid-template-columns: repeat(auto-fit, minmax(min(100%, 9rem), 1fr))` means "as many equal columns as fit, each at least 9 rem wide". On a phone at normal text size, two fit. At 200% text a rem is twice as wide, so only one fits and the tiles stack, each the full width. No media query is needed, and nothing spills sideways.

### Keeping the hierarchy

Start stays the filled, shadowed one. Baby crying stays the quieter lilac one with no shadow, and its heart keeps the clay color, because red belongs to "When to call" alone.

### The hint line

"Quick, calm ideas, one step at a time." was a third row. It is no longer drawn, but it stays inside the link as screen-reader-only text, so a screen reader still hears it after "Baby crying? Try this", now with a space between the two.

### Nothing jumps when the lesson card arrives

The lesson card loads its own files after Home opens. While it had a loading boundary of its own, the row under it was drawn first and then pushed down by the card's whole height, right when a parent might tap "Start tummy time". Now one boundary holds all of Home's sections, so they are drawn together once the card is ready. A unit test watches every change to the page and fails if the quick actions are ever on the page without the card; it failed on the old structure and passes on the new one. (Found by the independent review.)

### Tests changed, not weakened

The old tests checked the old design: the lead first, and each pill "sized to its words" and centered. Those rules no longer describe Home, so they were rewritten to check the new one just as strictly: both tiles on one row with the same top and height, each half the row, edge to edge, words centered in each, 44 px press areas, Start at least 56 px tall; at 200% text, the tiles stack, every line stays centered, and at 360 px a tile's words must really wrap so that check measures wrapped lines. The order test still reads the studio file, and now also checks that the lead sits right after the lesson card. The timer's Start and Stop checks are unchanged.

## 3. The steps, in order, old -> new

1. `order.ts`: added `LEAD_AFTER = "hero"`, the studio section the quick actions follow.
2. `Home.tsx`: old, the lead `<div>` came before `HOME_ORDER.map(...)`. New, the map draws each section and, after the `hero` one, the lead.
3. `Home.tsx`: old, a large pill and a `crying-link` with its chip and a visible hint. New, two links with the class `home-tile`, icon then label, and the hint in a `visually-hidden` span.
4. `styles.css`: old, `.home-lead` was a centered column, with `.btn--lead`, `.pill-label` and the `.crying-link` rules. New, `.home-lead` is the grid above and `.home-tile` draws both tiles. The old rules were removed because no code used them; `docs/design/README.md`, which still described them, was updated too.
5. `Home.tsx`: old, the lesson card had its own `<Suspense>`. New, one `<Suspense>` wraps every section, so the card's late arrival cannot push the row down.
6. `studio-picks.json`: the first departure now says what Home does and why, in Devin's words.
7. Tests: as in section 2. `docs/design/README.md` describes the tiles.

## 4. Build it yourself, and run it

Run in a terminal in the repo folder:

```
pnpm install --frozen-lockfile
pnpm build:shared
pnpm --filter @tummy/web test
pnpm build:demo
pnpm test:e2e:demo
```

To look at it yourself, run `pnpm --filter @tummy/web dev`, open the address it prints on your phone or in the browser's phone view (390 px wide), and compare Home before and after you answer the four "Make it yours" questions. Then set the browser's text size to 200% and check that the two tiles stack.

## Credits

No new libraries or assets. Icons are the Phosphor set already in the app (see `CREDITS.md`).

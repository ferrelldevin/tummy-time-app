# Large text: a one-row header and a two-row tab bar

At 200% text on a phone, the header now fits in one row (the logo, the Draft badge and Sign in), and the tab bar takes two rows instead of three. Every tab keeps its full-size word, the "When to call" tab keeps its red phone chip beside its words, and every control is still at least a 44 px target.

**Where this stands.** An offer for Devin to accept or close, on the branch `claude/large-text-bars`. CSS and tests only: no words, markup, data, stored fields or server code changed. Checked with unit tests, lint, types, the build and the bundle size check. The browser tests were updated but not run on this branch (see section 5); the numbers below are worked out from the CSS and the font, not measured in a browser.

## 1. What was built

| Change | Where |
|---|---|
| The header is a size container. As the page's text grows, the Draft badge first shows its icon only; then the name beside the logo goes to screen readers only and the header's targets become 45 px in px | `apps/web/src/styles.css` (`.app-header`, two `@container app-header` blocks) |
| At large text each tab is as wide as its word, so a row holds as many tabs as fit; the tab padding and the gap are in px | `apps/web/src/styles.css` (`@container bottom-bar`) |
| Unit tests for the new rules | `apps/web/src/styles.test.ts`, `apps/web/src/components/BottomBar.tabs.test.tsx` |
| Browser tests: the bar has at most two rows from 390 px wide at 200% text; the header is one row there and the open popover is drawn on top of the page | `apps/web/e2e-demo/nav.spec.ts`, `apps/web/e2e-demo/demo.spec.ts` |
| The design reference describes the header and the bar at large text | `docs/design/README.md` |

## 2. Why this way

### The problem

A browser check on a 393 x 727 phone screen at 200% text found that nothing was cut off and the automatic checks passed, but the header took two rows (about 210 px) and the tab bar three rows (about 185 px). Together that was more than half the screen, so less than half was left for the lesson or the timer.

Two things made them tall:

- **The header.** Its targets use `--target-min`, which is in rem (2.8125rem). That is 45 px at normal text, but 90 px at 200%. The logo, the name, "Draft" and Sign in no longer fit in one row, so the row wrapped.
- **The tab bar.** At large text each tab had `flex: 1 1 4rem`, a starting width of 4rem. At 200% that is 128 px, so only two tabs fit in a row and five tabs took three rows.

### What other platforms do

- **Apple.** iOS tab bars do not grow with larger text, because "that would leave very little room for the main content". Instead, at the accessibility text sizes, a long press on a tab shows a large copy of its label (the Large Content Viewer). Apple adds that growing with the text is always preferred where the layout allows it. Sources: WWDC 2019 session 261, "Large Content Viewer: Ensuring Readability for Everyone"; App Store Connect, "Larger Text evaluation criteria".
- **Material Design.** The navigation bar is for three to five destinations. Labels should be short, because they are not meant to wrap or be cut off, and the bar may hide when you scroll down and come back when you scroll up. Sources: Android Developers, "Navigation bar" (Compose); Material Design, "Bottom navigation".
- **WCAG.** 1.4.10 Reflow says fixed headers and footers can take most of the screen when text is large, and suggests letting them scroll or shrink at small sizes, as long as nothing is lost (technique C34). 1.4.4 Resize Text asks that text can reach 200% without losing content or functions.

### The options

| Option | Header plus bar at 200% on 393 px (estimate) | Kept | Lost |
|---|---|---|---|
| A. As it was | about 395 px | Everything | More than half the screen |
| B. Labels capped at a set size (like iOS) | about 140 px | One row of five | Words smaller than the page's own text. The accessibility statement says no text is smaller than the browser's base size, and a test enforces that. Changing that promise is not a builder's call |
| C. Four tabs as icons only (words for screen readers only), "When to call" with its chip and words | about 170 px | One row; "When to call" in words | The words "Home", "Lessons", "Timer" and "Log" on screen. A tired reader must know the icons |
| D. Hide the bar when scrolling down (Material) | changes | Full words | "When to call" goes off screen while reading, and it needs script. Rejected: the safety path is never hidden |
| **E. Picked: one-row header; tabs as wide as their words, so two rows** | **about 180 px** | **Every word on screen at full size, the chip, 44 px targets, the accessibility statement's promise** | About 10 px more than C |

E keeps the words, which matter most for this app's readers. It costs about the same height as C, and it needs no change to the accessibility statement. It is plain CSS, with no script.

### Why the header's name may hide

At 200% the name "TeleTummy" alone is about 230 px wide, too wide to share the row with Draft and Sign in. The name stays in the logo link for screen readers (the logo drawing is hidden from them), so the link is still read as "TeleTummy". The Draft badge already did the same under 360 px, showing only its icon, and its name stays for screen readers.

### Why px, not rem, for these sizes

`--target-min` is in rem so that targets grow a little with the text at normal sizes. At 200% it becomes 90 px, far above the 44 px rule, and that extra height is what pushed the header to two rows. The bottom bar already used 45 px in px at large text for the same reason, so the header now does too. The words themselves stay in rem and grow fully.

### A container query, not a media query

A media query's rem is the browser's base text size, so it cannot see text the page itself makes larger (the browser tests do that). A container query's rem is the page's own, and the query asks how wide the header or the bar is in that rem. When the header's inside is narrower than 20.5rem, the badge shows its icon only. When it is narrower than 18.25rem, the name hides and the targets go to px. At normal text the header's inside is at least 18.5rem on a 320 px phone, so the second step never applies there, and the first step only repeats what the 360 px rule already did.

### Does a container trap the popover?

A worry with a container is that it could make the header a stacking context, so the Draft popover's z-index (20) would count only inside the header and buttons further down the page could be drawn over it. The current CSS Containment 3 spec gives an `inline-size` container style and inline-size containment only, and no stacking context. A small stand-alone page checked the rule itself in Chromium 159: a child with z-index 20 inside an `inline-size` container stayed on top of a later sibling. That was not the app's own page, and Safari was not checked; the browser test below checks the real popover once the browser tests run. So the header sets no z-index of its own. A first version did give it `z-index: 20`, and the review found that this put the header's controls over the install card (fixed, z-index 19), where they caught taps meant for the card's top edge. A unit test now fails if the header gets a z-index, and a browser test opens the popover at 200% text and checks that the point in its middle belongs to the popover.

### The numbers (estimates)

Worked out from the CSS and the widths of the words in the Nunito font file (at 32 px, 200% text), not measured in a browser. The "before" numbers come from that check's screenshot.

| On a 393 x 727 screen at 200% text | Before | After (estimate) |
|---|---|---|
| Header | about 210 px (two rows) | about 63 px (one row) |
| Tab bar | about 185 px (three rows) | about 118 px (two rows) |
| Room left for the page, at the top of a screen | about 330 px (46%) | about 545 px (75%) |
| Room left after the header scrolls away | about 540 px (75%) | about 610 px (84%) |

The first tab row ("Home", "Lessons", "Timer") is about 320 px wide, with about 43 px to spare inside the pill on a 393 px phone and about 10 px on a 360 px phone. On a 320 px phone the bar still takes three rows.

## 3. The steps, in order, old -> new

1. `.app-header`: old, a flex row. New, `container: app-header / inline-size;` added before `display: flex`.
2. `@container bottom-bar (max-width: 18rem)`: old, `ul { flex-wrap: wrap }`, `li { flex: 1 1 4rem }`, `.bar-item { padding: var(--space-1) }`. New, `ul { flex-wrap: wrap; gap: 4px }`, `li { flex: 1 1 auto }`, `.bar-item { padding: 3px }`. The rest of the block (icons hidden, chip beside its word, the ring on the current tab) is unchanged.
3. New block `@container app-header (max-width: 20.5rem)`: the Draft badge drops its padding and its word is hidden for the eyes only, as in the 360 px media rule.
4. New block `@container app-header (max-width: 18.25rem)`: `.brand` and `.draft-badge` get 45 px minimums, the logo drawing is 45 px, `.brand__name` is hidden for the eyes only, and Sign in or Account is 45 px tall with 12 px side padding.
5. Tests: as in section 1. The new unit tests fail on the old CSS (there was no header container, and the tab basis was 4rem).
6. `docs/design/README.md`: the BottomBar row is updated and a Header row is added.

## 4. Build it yourself, and run it

Run in a terminal in the repo folder:

```
pnpm install --frozen-lockfile
pnpm build:shared
pnpm --filter @tummy/web test
pnpm build
pnpm check:size
pnpm build:demo
pnpm test:e2e:demo
```

To look at it yourself, run `pnpm --filter @tummy/web dev`, open the address it prints in the browser's phone view (393 x 727), and in the console run `document.documentElement.style.fontSize = "200%"`. The header should be one row and the bar two rows. Tap Draft: the popover should sit over the page.

## 5. What was not checked here

- The browser tests (`pnpm test:e2e:demo`) were not run on this branch, so the new browser checks and the estimates above still need a real run. If the bar test fails at 390 px, compare the first row's width with the numbers in section 2.
- axe was not run in a browser for this change. Only CSS changed, but run it with the browser tests.

## Credits

No new libraries or assets. Sources (also in `CREDITS.md`):

- Apple, WWDC 2019 session 261, "Large Content Viewer: Ensuring Readability for Everyone": https://developer.apple.com/videos/play/wwdc2019/261/
- Apple, App Store Connect Help, "Larger Text evaluation criteria": https://developer.apple.com/help/app-store-connect/manage-app-accessibility/larger-text-evaluation-criteria
- Android Developers, "Navigation bar" (Material 3 in Compose): https://developer.android.com/develop/ui/compose/components/navigation-bar
- Material Design, "Bottom navigation" (labels, hiding on scroll): https://m1.material.io/components/bottom-navigation.html
- W3C, Understanding WCAG 2.2, 1.4.10 Reflow: https://www.w3.org/WAI/WCAG22/Understanding/reflow
- W3C, Understanding WCAG 2.2, 1.4.4 Resize Text: https://www.w3.org/WAI/WCAG22/Understanding/resize-text
- W3C, WCAG technique C34, "Using media queries to un-fix sticky headers and footers": https://www.w3.org/WAI/WCAG21/Techniques/css/C34

Written with AI assistance. Waiting for review by Devin Ferrell.

# Sleeker buttons: less height, the same 44 px tap targets

Buttons are now drawn slimmer. A default button is 40 px tall instead of 45, and a large button (a screen's main action, such as Sign in or Next) is 48 px instead of 60. The space between things on a screen stays as it was. What a finger has to hit does not shrink: every button still takes a press across at least 45 px of height, one more than the 44 px our rules ask for.

**Where this stands.** Looks and tests only. No words, data, stored fields or server code changed. Checked with unit tests, lint, types and the demo build here; the new browser check runs in CI.

## 1. What was built

| Change | Where |
|---|---|
| Two size tokens: `--control-height` (2.5rem, 40 px) and `--control-height-large` (3rem, 48 px) | `apps/web/src/design/tokens.css` |
| `.btn` and `.btn--large` take their height from those tokens | `apps/web/src/styles.css` (Buttons and links) |
| An invisible tap layer, `.btn::after`, that reaches above and below a button drawn shorter than the 45 px target | `apps/web/src/styles.css` |
| One measure of "the area a finger can press", `pressBox`, used by every 44 px check | `apps/web/e2e/layout.ts`; used in `e2e/screens.spec.ts`, `e2e/account.spec.ts`, `e2e/log.spec.ts`, `e2e/offline-helpers.ts`, `e2e-demo/tour.spec.ts` |
| A browser check at 360, 390 and 430 px, light and dark | `apps/web/e2e-demo/slim-buttons.spec.ts` |
| Unit tests that read the tokens and the layer's rule | `src/design/tokens.test.ts`, `src/styles.test.ts` |
| The token table in the design reference | `docs/design/README.md` |

Before and after, at 390 px wide and the default text size (before: from the CSS; after: measured by the browser check in CI, which prints them):

| Button | Drawn before | Tap target before | Drawn after | Tap target after |
|---|---|---|---|---|
| Default (`.btn`), for example "Sign in to keep a log" on the timer screen, "Worried? See When to call" in the crying coach | 45 px | 45 px | **40 px** | 45 px |
| Large (`.btn--large`), for example Sign in, a lesson's Next, the Welcome choices | 60 px | 60 px | **48 px** | 48 px |
| Home's lead "Start tummy time" (`.btn--lead`) | unchanged: 56 px, its own rule, owned by the Home pull request (PR 90) | | | |
| The timer's Start and Stop (`.timer-panel__button`) | unchanged: 96 px, its own rule | | | |
| Header Sign in / Account pill, the bottom bar | unchanged: not buttons of this kind, and owned elsewhere | | | |

## 2. Why this way

### The root cause

Devin's words: "our buttons are so chunky, height-wise... I like having space and not everything being crammed, but I do like a sleek look." Two numbers made them chunky. `.btn` used `--target-min` (45 px) as its drawn height, so every button was exactly as tall as the smallest tap target allowed. `.btn--large` was a typed-in `3.75rem` (60 px), used for most screens' main action. Neither was a size someone chose for the look; one was a rule's minimum and the other a number with no token behind it.

### Drawn height and tap target are two different things

WCAG 2.2 measures a target by the area that takes the press, not by the paint (2.5.8, and 2.5.5 at 44 px, which is our own rule). So a button can be drawn 40 px tall and still be a 45 px target, if the 2.5 px above and below it also press it. Material Design does the same: its buttons are drawn 40 dp tall with a 48 dp touch area.

The layer is `.btn::after`: absolutely placed, with no fill, border or shadow, so it is invisible, and a press on a pseudo-element is a press on the element it belongs to. It needs `position: relative` on `.btn` so it is placed from the button.

```css
.btn::after {
  content: "";
  position: absolute;
  top: min(0px, calc((100% - var(--target-min)) / 2));
  bottom: min(0px, calc((100% - var(--target-min)) / 2));
  left: 0;
  right: 0;
}
```

`100%` here is the button's height inside its border (an absolutely placed box is measured from its parent's padding box). On a 40 px button with a 2 px border that is 36 px, so `top` and `bottom` are (36 - 48) / 2 = -6 px from the inside of the border, which is 4 px outside the pill: 48 px in all (the target was 45 px when this chapter was written, and went to 48 px in [chapter 79](79-screen-round.md)). On a button that is already 48 px or taller (a large button, the timer, a label that wraps at large text), the sum is 0 or more and `min(0px, ...)` keeps it at 0: the layer adds nothing. So one rule works for every size, and at 200% text, where the tokens double, the layer reaches 96 px.

### Why not draw a smaller pill inside a 45 px button

That was the other way: keep the button 45 px and paint the pill on a `::before` 2.5 px in from the top and bottom. It would have kept every existing 44 px check as it was. It was not chosen because:

- axe could no longer check the words' contrast. It reads a button's background from the button, and gives up ("incomplete") when a pseudo-element paints behind the text. Every button's contrast would have gone unchecked without anything failing.
- Every rule that colors a button (the Home hero, the coach, a future urgent button) would have had to paint the pseudo-element instead of the button, or paint a 45 px box behind a 40 px pill.
- The focus ring would sit around the larger invisible box, not the pill.

The layer adds nothing a person or axe can see, and changes no colors.

### The 44 px checks now measure the press area

Five checks measured a button's own box (`boundingBox()` or `getBoundingClientRect()`). A 40 px button would fail them while still being a 45 px target. Each now calls `pressBox` (in `e2e/layout.ts`), the one copy every 44 px check imports. For a control with no layer it is exactly its own box, so nothing else is measured differently, and the 44 px limit is unchanged. For a control with a layer it works in three steps, so a number read from CSS alone can never pass a target that is not really there:

1. **Reach.** How far each absolutely placed `::before` or `::after` reaches past the drawn box, from its computed `top`, `bottom`, `left` and `right`.
2. **Clip.** Any box around the control whose `overflow` is not `visible` (or that has paint containment) cuts the layer off at its inside edge, so the reach is cut to that box.
3. **Proof.** The browser is asked, with `document.elementFromPoint`, what a press lands on just inside each grown edge and halfway into the band it adds, at a quarter, half and three quarters of the way along. Each must land on this control, not on another control or on nothing. A point off the screen cannot be asked about, so then the control is scrolled to the middle of the screen first and every scroll position is put back. If any probe fails, the target counts as its drawn size, and a 40 px button then fails the 44 px check.

A self-check in `e2e-demo/slim-buttons.spec.ts` proves steps 2 and 3 work: it draws three made-up 40 px buttons with the real `.btn` rules. The free one measures 45 px; one inside a box with `overflow: hidden` and one with something laid over the band above it must both measure 40 px.

A measure is only worth something if it is true, so the new browser check proves it: for every button it asks the browser, with `document.elementFromPoint`, what a press lands on at the top and bottom edges of the press area that `pressBox` reports, and just outside the drawn pill, in the middle and at each end, where the pill's round end meets its straight edge (a press in a rounded-off corner misses on any button, and should). Every one must land on the button.

Two things the first CI runs taught the check, both about measuring, not about the buttons. It removes a button's minimum height for a moment to measure its words alone; on a short page that pulled the scroll back, so the probes that followed used a box 8 px off. The probes now run first, on the resting layout, and the scroll is put back. And it waits for the screen's slide-in to end, so no box is measured halfway through it.

### What the browser check fails on

`e2e-demo/slim-buttons.spec.ts` has three walks, each at 360, 390 and 430 px, light and dark, each in a fresh page:

- **Signed out:** Home, the crying coach, a lesson, the timer, Welcome, Sign in, Sign in with a family code and When to call.
- **Signed in** as the demo's sample family: Who is using this phone (and its "I'm new here" form), The basics, How to log, the Log, the Log after a delete (when Undo shows), a logged time, Add a time, Home, the timer, Your account, Who is logging, Times logged by, Change who is using and Add your own sign-in.
- **A guided lesson and the dialog:** each step of the first lesson (Let's go, the practice pictures, Remember, Try it, saved for later, done), then a new visit opens the "Let's check in" dialog over another lesson. The dialog is measured in both states: its first question, and "How did it go?". With a modal dialog open, only the dialog's buttons are measured and only its controls count as neighbours, because the page behind it is covered and cannot be pressed.

For every button it fails if:

- the press area is under 44 by 44 px, or a press at its edges misses the button;
- another link, button or field sits inside a button's press area (a layer reaching over a neighbour would steal its taps);
- the layer paints anything;
- a button is drawn taller than its token, unless its own words need the room (it measures the height with no minimum to tell);
- a label is cut off at the side, or the page scrolls sideways;
- the timer's Start is under 88 px, or the layer adds anything to the buttons with their own height (the Home hero and the timer).

It also fails if the walk did not meet both a default and a large button, so it cannot pass by measuring nothing. At 390 px light it prints each button's drawn and tap height for the review.

What it printed in CI (390 px, light; drawn and tap height in px):

| Screen | Button | Kind | Drawn | Tap |
|---|---|---|---|---|
| Home | Start tummy time | own (hero) | 76 | 76 |
| Home | Get started | default | 40 | 45 |
| Baby crying | Start breathing | large | 48 | 48 |
| Baby crying | Worried? See When to call | default | 40 | 45 |
| A lesson | Let's go | large | 48 | 48 |
| Timer | Start | own (timer) | 96 | 96 |
| Timer | Sign in to keep a log | default | 40 | 45 |
| Welcome | Create a family / Sign in / Sign in with a family code | large | 48 | 48 |
| Sign in | Show password | default | 40 | 45 |
| Sign in | Sign in / Sign in with a family code | large | 48 | 48 |

### Left alone, on purpose

- The Home "Start tummy time" pill and the "Baby crying?" pill: the Home pull request (PR 90) owns them and gives the hero its own height.
- The timer's big Start and Stop: its own `6rem` rule wins over the token, and a test asks for at least 88 px.
- The bottom bar (PR 93) and the header's Sign in / Account pill (PR 89).
- Fields (`.field__input`, 52 px) and choice cards: not buttons; a later pass can look at them with Devin.
- The shared theme `ferrelldevin/arsenal-theme` sets no button height this app uses. Its only size rule is `.rb-toggle` (its light/dark switch, at least 44 px), and this app does not load that theme.

## 3. The steps, in order, old -> new

**1. Two size tokens** (`apps/web/src/design/tokens.css`, in the Sizes block)

Old:
```css
  --target-min: 2.8125rem;
  --focus-width: 0.1875rem;
```
New:
```css
  --target-min: 2.8125rem;
  /* Buttons: how tall a button is drawn. ... */
  --control-height: 2.5rem;
  --control-height-large: 3rem;
  --focus-width: 0.1875rem;
```

**2. The button takes the token, and becomes the layer's frame** (`apps/web/src/styles.css`)

Old:
```css
.btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-height: var(--target-min);
  min-width: var(--target-min);
```
New:
```css
.btn {
  position: relative;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-height: var(--control-height);
  min-width: var(--target-min);
```
The width keeps `--target-min`: a button is never narrower than a target, so the layer only has to reach up and down.

**3. The tap layer** (`apps/web/src/styles.css`, new, right after `.btn`): the `.btn::after` rule shown in section 2.

**4. Large buttons** (`apps/web/src/styles.css`)

Old:
```css
.btn--large {
  min-height: 3.75rem;
  font-size: var(--font-size-lead);
}
```
New:
```css
.btn--large {
  min-height: var(--control-height-large);
  font-size: var(--font-size-lead);
}
```
The words stay at the lead size (18 px); only the padding around them shrinks.

**5. One measure for the 44 px checks** (`apps/web/e2e/layout.ts`, new `pressBox` and `tapBox`; in each of the four e2e files)

Old:
```ts
const box = await targets.nth(i).boundingBox();
```
New:
```ts
// The area a finger can press, a button's tap layer included (layout.ts, pressBox).
const box = await tapBox(targets.nth(i));
```
In `e2e-demo/tour.spec.ts`, the check used to run inside the page with its own copy of `pressBox`. Now one call picks the controls to measure (inside the page), and each is measured with the shared `tapBox`:

Old:
```ts
return page.evaluate((name) => {
  const pressBox = (el: Element) => { /* a second copy, CSS values only */ };
  ...
  const box = pressBox(target);
```
New:
```ts
const picked = await all.evaluateAll((els) => /* which controls, and whether it is a card */);
for (const { i, card, text } of picked) {
  const control = all.nth(i);
  const box = await tapBox(card ? control.locator("xpath=ancestor::label[1]") : control);
```

**5b. The measure proves its edges** (`apps/web/e2e/layout.ts`, `pressBox`)

Old: the box grown by the layer's CSS values, and nothing else.
```ts
top = Math.min(top, r.top + px(own.borderTopWidth) + t);
```
New: the same reach, cut by any clipping box around the control, then proved by the browser's hit test; any probe that misses means the drawn size.
```ts
const full = reach(drawn, false);          // CSS only
const first = reach(drawn, true);          // cut by overflow and paint containment
const points = probes(drawn, first);       // just inside each grown edge, and halfway in
if (unclipped && points.every(onScreen) && points.every(takesPress)) return result(first);
el.scrollIntoView({ block: "center", inline: "center", behavior: "instant" });
return result(proved());                   // scroll positions are put back afterwards
```

**6. Tests.** `tokens.test.ts` reads the two tokens: the default is under the target but at least 36 px, and at most 8 px under it; the large one is a full target on its own and at most 52 px, so it cannot creep back to 60 unnoticed. `styles.test.ts` checks that `.btn` and `.btn--large` use the tokens, that the layer's rule is exactly as above and paints nothing, and that no other rule reuses `.btn::after`. Since chapter 79 it also checks that every group of buttons that can wrap onto two rows keeps `--button-stack-gap` (8 px) between the rows. Each was tried against a broken copy (the large token back at 3.75rem, the layer's `top` set to 0) and failed. The browser check is section 2's list, and its self-check fails the measure itself if a clipped or covered layer is counted.

**7. Room between two buttons in a card** (`apps/web/src/styles.css`, `styles.test.ts`)

The stronger measure found a real fault on Your account, signed in: "Who is logging" and "Change who is using this phone" are two full-width buttons one under the other in a card, and a card puts no space between its children, so they touched. Each tap layer reaches 2.5 px above and below its 40 px pill, so the lower button's layer lay over the bottom of the upper one and took its presses: the upper target was really 42.5 px. The CSS-only measure had reported 45. The root cause is the missing space, so that is what changes (the 44 px limit does not).

Old: no rule; the two buttons touched.
New:
```css
.card > .btn--block + .btn--block {
  margin-top: var(--space-4);
}
```
12 px is the card's own rhythm and more than the 5 px the two layers need. It is scoped to a card's own children, so screens that space their buttons with a flex `gap` (Home, the crying coach) are not changed. A unit test reads the rule and was tried against a broken copy (failed). The browser check also gained a neighbour test: every control's press area is measured in one scroll position, and no button's area may share any space with another control's area, layer included. Only controls in the same scrolling box are compared: the page scrolls inside `.app-scroll`, so a button scrolled off the top can sit, in screen pixels, where the hidden skip link waits above the header, though the two never meet on the screen (the first CI run of this check said exactly that).

**8. Ready to run on an iPhone browser (WebKit)** (`apps/web/e2e-demo/slim-buttons.spec.ts`)

Safari on an iPhone draws pages with WebKit, and so do most other iPhone browsers, Chrome included. WebKit can round the tap layer's 2.5 px edges differently from Chromium, so the press area can come out a fraction of a pixel different there. The demo config on `main` has no WebKit project yet; the visual-gate pull request (PR 94) adds two, `iphone-13` and `iphone-se`. Playwright configs belong to that pull request, so this one does not add a project. It only lets the check run in those projects when they arrive. Until then no project has those names, so nothing changes on `main`.

Old (both places that skip):
```ts
test.skip(testInfo.project.name !== "android", "runs once, in the android project");
```
New:
```ts
const RUNS_IN = new Set(["android", "iphone-13", "iphone-se"]);
const RUNS_IN_REASON = "runs in android (Chromium) and the two iPhones (WebKit) only";
// ...
test.skip(!RUNS_IN.has(testInfo.project.name), RUNS_IN_REASON);
```
Why both iPhones: the walks set their own widths (360, 390 and 430 px), so a project's own width (320 px on Playwright's iPhone SE, 390 px on its iPhone 13) does not limit them. What still differs between the two is pixel ratio (3 on the iPhone 13, 2 on the SE; the android project's Pixel 5 is 2.75), and that changes how a 2.5 px edge rounds to screen pixels. The `small-phone` and `large-phone` projects stay skipped: they are Chromium at one other size each, which the walks' own sizes already cover. Not yet seen running in WebKit: that happens in CI once PR 94 is merged.

**9. Meeting the new Home and the quiet notices** (`apps/web/e2e-demo/hero-size.spec.ts`, `apps/web/e2e-demo/slim-buttons.spec.ts`)

Two pull requests merged into `main` while this one was open: Home in the studio's order (PR 90, chapter 34) and the quiet notices (PR 108, chapter 44). Merging `main` in raised two things.

First, Home's "Start tummy time" is now `.btn--lead`, 56 px by its own rule; `.btn--hero` is gone. The browser check's list of buttons with their own height rule named the old class, so it would have measured the lead pill as a plain large button and expected 48 px. It now names the new one.

Old:
```ts
const OWN = ["btn--hero", "timer-panel__button"];
```
New:
```ts
const OWN = ["btn--lead", "timer-panel__button"];
```

Second, PR 90 added a browser check, `hero-size.spec.ts`, that the timer's links are centered and "at least 44 px tall". It read the drawn box, which on this branch is 40 px, so it would fail every slim button, though each one's press area is 45 px. The root cause is the same one section 5 fixed in the other e2e files: a 44 px check has to measure the area that takes the press. It now uses `tapBox`, and checks the width too. The two buttons drawn big on purpose keep a floor on their drawn size: Home's lead at 56 px, the timer's Start and Stop at 88 px.

Old:
```ts
function expectCentredButton(box: Box, name: string, minHeight = 44) {
  // ...
  expect(box.height, `${name} is at least ${String(minHeight)} px tall`).toBeGreaterThanOrEqual(minHeight);
}
```
New:
```ts
function expectCentredButton(box: Box, name: string, drawnMin?: number) {
  // ...
  expect(box.press.height, `${name}'s tap target is at least 44 px tall`).toBeGreaterThanOrEqual(44);
  expect(box.press.width, `${name}'s tap target is at least 44 px wide`).toBeGreaterThanOrEqual(44);
  if (drawnMin !== undefined) {
    expect(box.height, `${name} is drawn at least ${String(drawnMin)} px tall`).toBeGreaterThanOrEqual(drawnMin);
  }
}
```
`measure` takes `press: await tapBox(page.locator(selector).first())` beside the drawn box.

The quiet notices changed how a notice is drawn (no side stripe), not its buttons, so nothing there needed a change. The walks still open the same screens: Home's "Baby crying? Try this" is a link with a pill inside it, not a `.btn`, so it is not measured as a button, but it still counts as a neighbour in the overlap check.

## 4. Build it yourself, and run it

Runs in: a terminal (Git Bash, macOS or Linux), at the repo root

```bash
pnpm install --frozen-lockfile
pnpm build:shared
cd apps/web && npx vitest run src/design/tokens.test.ts src/styles.test.ts
cd ../.. && pnpm lint && pnpm --filter @tummy/web typecheck && pnpm build:demo
```

The browser check needs Playwright's Chromium (CI has it):

Runs in: a terminal, at the repo root

```bash
pnpm build:shared
cd apps/web && npx playwright test -c playwright.demo.config.ts slim-buttons.spec.ts --project=android
```

Once the iPhone projects are in the config (PR 94), add `--project=iphone-13 --project=iphone-se` to run it in WebKit too (needs Playwright's WebKit: `npx playwright install webkit`).

To look yourself: `pnpm --filter @tummy/web dev`, open the app in the browser's phone view at 390 px wide and go to Sign in. The Sign in button is 48 px tall. In the browser's element picker, hover a default button (the "Sign in to keep a log" link on the timer screen, signed out): the pill is 40 px, and the `::after` under it shows the 45 px area that takes a press.

## Credits

No new library, asset or source. The 40 px drawn button with a larger touch area follows the pattern Material Design 3 documents for its buttons (m3.material.io, Buttons, specs and accessibility).

Written with AI assistance. Waiting for review by Devin Ferrell.

# Home in the studio's saved order, with a test that holds it there, and a leaner top

Devin asked for the app to use the design studio's current settings. The studio's saved Home order is: the two big actions ("Start tummy time" and "Baby crying?"), then today's tummy time, then the "When to call" card, then the next lesson. Home was showing the next lesson second. This chapter moves it, and checks the studio's picks into the repo so a test can keep Home and the studio in step.

**Where this stands.** Sections 1 to 5: order only; every section keeps its words, links and tests. Section 6: the top of Home shows the app's name once (in the header) and leads with "Start tummy time"; unused greeting strings removed, no words added. Section 7: "Start tummy time" and "Baby crying? Try this" are centered and sized to their words, not bars across the screen, and so are the timer's Start button and links; a browser test checks it at 360, 390 and 430 px. No data, routes, words or stored fields changed.

## 1. What was built

| Change | Where |
|---|---|
| The studio's saved picks, checked in as a small JSON file | `docs/design/studio-picks.json` |
| One exported list of Home's sections, in the studio's order | `apps/web/src/pages/home/order.ts` |
| Home builds each section once and draws them in that list's order | `apps/web/src/pages/Home.tsx` |
| A test that reads the JSON file and checks the list and the drawn page against it, with and without a plan, plus an axe run with the lesson card drawn | `apps/web/src/pages/home/home-order.test.tsx` |
| The design notes now name the saved order and the file | `docs/design/README.md` |

## 2. Why this way

**Root cause: the picks were never in the repo.** Chapter 31 wrote the studio's Home order down by hand as "next lesson, today, when to call, journey". In the studio, "journey" is the next lesson and lesson progress, so that line counted one section twice and put it in the wrong place. Nothing in the repo held the studio's own list, so no test could notice. Fixing only the order in `Home.tsx` would have fixed the symptom. Checking in the picks and testing against them fixes the cause.

**One list, used by the page and read by the test.** `HOME_ORDER` lives in its own file, so a test can import it without drawing the page. Home builds a `Record` of its four sections and draws them with `HOME_ORDER.map(...)`. Because the type is `Record<HomeSection, ReactNode>`, TypeScript fails if a section is added to the list but not built, or built but not in the list.

**Test what a person meets, not the list alone.** The first test compares `HOME_ORDER` with the JSON file. That is not enough by itself: someone could draw a section outside the list. So the next two tests draw the real app at `/` and find each section the way a person would: the "Start tummy time" link, the "Today" heading, the "When to call" link inside the main area (the tab bar has one too), and the next lesson or "Make it yours" heading. They sort those by where they sit in the page (`compareDocumentPosition`) and compare with `homeOrder`. Moving a section by hand now fails the build.

**Checked that it can fail.** With the old order put back in `order.ts`, all three tests fail. With the new order, they pass.

**Tabs are not touched here.** The JSON file also records the studio's tab picks. Its `source` line says why the app keeps "When to call" where the studio has "Family" (the build plan needs it one tap from every screen) and keeps the word "Lessons" for "Learn". The `tabs` list is the target: five tabs, with Timer. The bar on this branch still has four, so a `tabsStatus` line in the file says so plainly, and that the bar matches the list once the five-tab bar change (PR 93) lands. That change owns the tab bar, so it adds the test that holds the bar to `tabs`; this one adds no tab test.

**Keyboard order follows the page.** Tab moves through Home in the new order: the two big actions, today, the "When to call" card, then the lesson. The number of stops is the same, so the keyboard browser test still reaches the tab bar in the same number of presses.

## 3. Old -> new

`apps/web/src/pages/Home.tsx`, the order of the sections:

```
hero actions                       ->  hero actions
next lesson (or "Make it yours")       today
today                                  when to call card
when to call card                      next lesson (or "Make it yours")
```

`apps/web/src/pages/Home.tsx`, how they are drawn:

```
four blocks written one after       ->  const sections: Record<HomeSection, ReactNode> = { hero, today, call, journey };
another inside <Page>                   {HOME_ORDER.map((key) => <Fragment key={key}>{sections[key]}</Fragment>)}
```

`apps/web/src/pages/home/order.ts` (new):

```
(none)                              ->  export const HOME_ORDER = ["hero", "today", "call", "journey"] as const;
```

`docs/design/README.md`:

```
Home in the studio's order          ->  Home in the studio's saved order (the two big actions, today,
(next lesson, today, when to call)      when to call, then the next lesson); picks in studio-picks.json,
                                        checked by a test
```

## 4. Build it yourself

1. Save the design tool's picks as JSON in the repo, with a `source` line saying where they came from and any place the app knowingly differs.
2. Write the page's section order as one exported `as const` array, and make a type from it: `(typeof ORDER)[number]`.
3. In the page, build each section once in a `Record<ThatType, ReactNode>`, then draw them with `ORDER.map`, each wrapped in a `Fragment` with a `key`.
4. In a test, read the JSON with `readFileSync` and `import.meta.dirname`. Check the array equals it. Then render the page, find one element per section by role and name, sort them by `compareDocumentPosition`, and check that order equals it too.
5. Change the array to a wrong order and run the test, to see it fail. Then put it back.

## 5. Run it

```
pnpm install --frozen-lockfile
pnpm build:shared
cd apps/web && npx vitest run src/pages/home/home-order.test.tsx src/components/studio-layout.test.tsx
pnpm --filter @tummy/web dev
```

Open Home at a phone size. Under the two big actions you see "Today", then the "When to call" card, then your next lesson (or "Make it yours" before you set up a plan).

## 6. A leaner top: the name once, then "Start tummy time"

Devin looked at Home on a phone and counted what came before the first action: the logo and "TeleTummy" in the header, a greeting line ("Good morning"), "TeleTummy" again as a big title, and only then "Start tummy time". That is a lot to read past for a tired parent holding a baby. The plan he said yes to: keep the logo and "TeleTummy" once, in the header; drop the repeated title and the greeting; lead with "Start tummy time", with "Baby crying?" right under it.

**Root cause.** Every screen is a `Page`, and `Page` always draws its title as a visible h1. Home's title is the app's name, so on Home alone the h1 repeated the header. The greeting was Home's `eyebrow`, a line drawn above that h1.

**Keep the h1, hide it from sight only.** A screen still needs one h1 that names it. Screen reader users jump to it, it starts the tab title, and `Page` moves focus to it after a navigation so the new screen is announced. Taking the h1 out would break all three. Making the header's name the h1 would give every other screen two h1s. So `Page` gets one opt-in setting, `titleHidden`, that adds the existing `visually-hidden` class to the h1. Only Home uses it. Screen readers, the tab title and the focus move work as before; nothing is drawn. Every other screen is unchanged.

**No gap left behind.** A hidden h1 is taken out of the flow, but the rule that spaces the part after a title (`.page > .page-heading + *`) still added a gap above the two big actions. One rule in Home's block of `styles.css` sets that gap to 0 when the title is hidden.

**Keyboard users can still see where focus is.** After a navigation, `Page` moves focus to the h1. On every other screen, a keyboard user then sees that h1 with the thick focus ring (`.page-heading:focus-visible`). On Home the h1 is 1 px and clipped, so the ring was there but out of sight: Enter on "Home" in the tab bar left focus somewhere the person could not see. Two fixes were weighed:

| Option | Screen reader hears | Keyboard user sees | Picked? |
|---|---|---|---|
| Move focus to `main` on Home instead of the h1 | "main", not the screen's name | `main` has no ring today (`.app-main:focus` turns it off), so still nothing | No: loses the announcement and fixes nothing for the eye |
| Draw the hidden h1 while it has keyboard focus | "TeleTummy, heading level 1", as now | "TeleTummy" with the same ring as every other screen's h1 | Yes |

So one more rule in Home's block undoes `visually-hidden` while the h1 matches `:focus-visible`. It is the same pattern as the skip link: hidden until the keyboard reaches it. When focus moves on, the h1 hides again and "Start tummy time" moves back to the top. A tap or a click never shows it, because the browser does not set `:focus-visible` for focus that follows a tap, so on a phone the top of Home stays lean. The "no gap" rule now applies only while the h1 is hidden (`:not(:focus-visible)`), so the drawn h1 gets the normal gap under it.

**No dead words.** The four greetings ("Good morning", "Good afternoon", "Good evening", "Up in the night? You are doing great.") are no longer shown anywhere, so they and the `greeting()` function are gone. `home.intro` ("Pick what you need right now.") was already shown nowhere, so it went too. No words were added or changed. With a plan set up, the "Corrected age" line still sits above the two big actions; it is not a link or button, so "Start tummy time" is still the first stop after the skip link.

**Tests.** A new block in `home-order.test.tsx` checks what a person meets: there is exactly one h1, it is "TeleTummy" and screen-reader only; there is no greeting line; the part right after the h1 holds "Start tummy time", and that is the first link or button in the main area; the header still shows "TeleTummy" once; and axe finds no problems. With a plan, "Start tummy time" is still the first action. Run against the old Home, the first of these fails. The existing checks that Home's h1 named "TeleTummy" takes focus (`App.test.tsx`, `e2e/home.spec.ts`) still pass, which is the point: the heading is still there for the people who use it. The browser tests that waited for Home's h1 with `toBeVisible()` now use `toBeAttached()`, since it is in the page but not drawn (`e2e/home.spec.ts`, `e2e/offline.spec.ts`, `e2e/policy.spec.ts`, and `e2e/screens.spec.ts` for `/` only; every other screen there is still checked as visible). Playwright counts a 1 px box as "visible", so the old checks passed while saying something untrue. The keyboard test in `e2e/home.spec.ts` now also checks that Home's h1, once focused from the tab bar, is drawn with a ring at least 3 px thick, and that the next Tab goes to "Start tummy time" and hides it again.

### Old -> new

`apps/web/src/pages/Home.tsx`:

```
function greeting(now) { ... morning / afternoon / evening / night }   ->  (removed)
<Page title={en.home.title} eyebrow={greeting(new Date())}>            ->  <Page title={en.home.title} titleHidden>
```

`apps/web/src/components/Page.tsx`:

```
(no setting)                                    ->  titleHidden?: boolean
<h1 ... className="page-heading">               ->  <h1 ... className={titleHidden ? "page-heading visually-hidden" : "page-heading"}>
```

`apps/web/src/styles.css`, Home block:

```
(none)                                          ->  .page > .page-heading.visually-hidden:not(:focus-visible) + * { margin-top: 0; }
(none)                                          ->  .page-heading.visually-hidden:focus-visible { position: static; width: auto;
                                                      height: auto; margin: 0; overflow: visible; clip-path: none;
                                                      white-space: normal; }
```

`apps/web/e2e/home.spec.ts` (and the same first line in `offline.spec.ts`, `policy.spec.ts`, `screens.spec.ts` for `/`):

```
h1 "TeleTummy" toBeVisible()                    ->  h1 "TeleTummy" toBeAttached()
keyboard back to Home: h1 toBeFocused()         ->  h1 toBeFocused(); drawn (taller than 1 px); ring >= 3 px;
                                                    Tab -> "Start tummy time" focused; h1 hidden again
```

`apps/web/src/strings/en.ts`, `home` group:

```
morning, afternoon, evening, night, intro       ->  (removed; nothing shows them)
title: "TeleTummy"                              ->  title: "TeleTummy" (unchanged; now screen-reader only on Home, and the tab title)
```

What you see at the top of Home:

```
[logo] TeleTummy            Sign in      ->  [logo] TeleTummy            Sign in
Good morning                                 [ Start tummy time ]
TeleTummy                                    Baby crying? Try this
[ Start tummy time ]
Baby crying? Try this
```

### Run it

```
cd apps/web && npx vitest run src/pages/home/home-order.test.tsx src/App.test.tsx
pnpm --filter @tummy/web dev
```

Open Home at a phone size: the header shows the logo and "TeleTummy" once, and "Start tummy time" is the first thing under it, after the corrected-age line, when there is one. With a screen reader, the heading list still has one level 1 heading, "TeleTummy". Press Tab once to reach the skip link, Enter, then Tab: focus lands on "Start tummy time". Then, with the keyboard only, go to "When to call" in the tab bar and press Enter, then come back with "Home" and press Enter: "TeleTummy" shows at the top of Home with the focus ring, and one more Tab hides it and moves to "Start tummy time".

## 7. Buttons the size of their words, in the middle

**What Devin saw.** On his phone, "Start tummy time" was a huge bar from edge to edge, with its words pushed to the left, and "Baby crying? Try this" was a second bar just as big. The timer screen had the same thing: a Start button 6rem tall across the whole card, and a stack of full-width links under it. His words: "we don't always need to take up the entire width".

**Root cause.** Two rules made every one of these a bar. The `block` prop on `Link` and `Button` adds `.btn--block`, which is `width: 100%`. And `.btn--hero` set `justify-content: flex-start` and `text-align: left`, so the icon and words sat at the left of that bar. The Baby crying link was a `.calm-card`, which is a full-width card by design (the "When to call" card still uses it, and should). Shrinking the bars with a max width would only hide the cause, so the fix takes `block` off these controls and lets each one size to its content inside a centered column.

**How the professionals size a main action.** Apple's Human Interface Guidelines ask for a hit area of at least 44 by 44 points, one or two prominent (filled) buttons per view at most, and a filled style, not size, to mark the main action. Its watchOS section is the one place it asks for full-width buttons, because a watch screen is tiny. Devin pointed to Apple Health and Headspace as the bar: both are calm apps that lead with one clear main action rather than a stack of full-width bars. I did not open either app for this chapter, so their screens were not measured; the sizes below come from the guidelines and the studio picks. The studio picks (radius 21, compact, soft depth) point the same way.

**What changed.**

- "Start tummy time" is a filled sage pill, centered, sized to its icon and words, at least 15rem wide (or the column, if that is smaller) and 3.5rem tall, with the soft shadow. The icon and words are centered together inside it.
- "Baby crying? Try this" is a small lilac pill with no shadow, shorter than Start, centered under it, and its hint "Quick, calm ideas, one step at a time." is a plain muted line under the pill. Pill and hint are one link, as before, so a screen reader still reads both, and the whole of it is the tap target.
- The timer's Start/Stop is a centered pill, at least 16rem wide and still 6rem tall: it is tapped one-handed while holding a baby, and `e2e/log.spec.ts` holds it to at least 88 px tall. Only its width changed. The card around it centers its contents.
- The timer's other links (help with crying, add a time, see your log, sign in to save, try again) sit in a centered column, each the size of its words.
- The words did not change. Every string is still in `en.ts`.

Each control keeps `max-width: 100%`, so at 200% text on a 320 px phone the words wrap inside it instead of pushing the page sideways (the existing 200% tests still cover this).

### Old -> new

`apps/web/src/pages/Home.tsx`, the hero:

```
<Link ... appearance="primary" block large className="btn--hero">   ->  <Link ... appearance="primary" large className="btn--hero">
<RouterLink to="/baby-crying" className="calm-card">                ->  <RouterLink to="/baby-crying" className="crying-link">
  <span className="calm-card__icon"><Icon heart/></span>                 <span className="crying-link__chip">
  <span className="calm-card__text">                                       <Icon heart/> Baby crying? Try this <Icon arrowRight/>
    <span className="calm-card__title">Baby crying? Try this</span>      </span>
    <span className="calm-card__hint">Quick, calm ideas...</span>        <span className="crying-link__hint">Quick, calm ideas...</span>
  </span>
  <Icon arrowRight/>
```

`apps/web/src/styles.css`, Home block:

```
.hero-actions { display: grid; grid-template-columns: minmax(0, 1fr); }
  ->  .hero-actions { display: flex; flex-direction: column; align-items: center; text-align: center; }
.btn--hero { min-height: 4.75rem; justify-content: flex-start; text-align: left; border-radius: var(--radius-2); }
  ->  .btn--hero { min-height: 3.5rem; min-width: min(100%, 15rem); padding-inline: var(--space-6); }  (pill from .btn, centered)
.btn--hero > .icon { round badge }   ->  (removed; a plain icon is enough in a compact pill)
(nothing)                            ->  .crying-link, .crying-link__chip, .crying-link__hint
```

`apps/web/src/pages/log/StartTummyTime.tsx` and the timer block of `styles.css`:

```
<Button block className="timer-panel__button">        ->  <Button className="timer-panel__button">
.timer-panel { align-items: stretch; }                 ->  .timer-panel { align-items: center; }
.timer-panel__button { min-height: 6rem; }             ->  .timer-panel__button { min-height: 6rem; min-width: min(100%, 16rem); }
<CoachLink/> <Link block>See your log</Link>           ->  <div className="timer-actions"> <CoachLink/> <Link>See your log</Link> </div>
<Button variant="secondary" block>Try again</Button>   ->  <div className="timer-actions"><Button variant="secondary">Try again</Button></div>
```

What you see at the top of Home:

```
[ (clock)  Start tummy time              ]   ->        ( (clock) Start tummy time )
[ (heart) Baby crying? Try this        > ]               ( (heart) Baby crying? Try this > )
[         Quick, calm ideas, ...         ]               Quick, calm ideas, one step at a time.
```

### The test that holds it

`apps/web/e2e-demo/hero-size.spec.ts` opens the demo at 360, 390 and 430 px wide. For Home's Start, the Baby crying pill, the timer's Start and Stop, and every link under the timer card it measures:

- the control's width, which must be more than 24 px narrower than the column it sits in (so a full-width bar fails). For the Baby crying pill the column is the hero's, not its own link, which is itself only as wide as its words;
- the control's centre against the column's centre, within 2 px;
- the centre of everything inside the control (icon and words, measured as one box with a DOM `Range`) against the control's centre, within 2 px (so words pushed to one side fail);
- its height: at least 44 px, Start on Home at least 56 px, the timer button at least 88 px, and the Baby crying pill shorter than Start.

Can it fail? The browser tests run in CI only, so it was not run against the old layout. By its measurements it would: the old Start filled the column (width check), and its icon and words sat at the left (content-centre check).

### Run it

```
pnpm build:demo
cd apps/web && npx playwright test -c playwright.demo.config.ts e2e-demo/hero-size.spec.ts --project=android
```

Or open Home with `pnpm --filter @tummy/web dev` at a phone size: Start sits in the middle, the Baby crying pill and its hint under it; tap Start for the timer and check the button and links are centered too, in light and dark.

## Credits

No new library, asset or source.

Written with AI assistance and reviewed by Devin Ferrell.

# Home in the studio's saved order, with a test that holds it there, and a leaner top

Devin asked for the app to use the design studio's current settings. The studio's saved Home order is `hero`, `today`, `call`, `journey`. In the studio's own code those keys mean: the next lesson card, today's tummy time, the "When to call" card, and "Your lessons" (a short list of lesson rows). By Devin's decision, Home leads with "Start tummy time" and a small "Baby crying?" pill above those four. This chapter checks the studio's saved state into the repo, draws Home from it, and adds a test that checks both the order and what each section is.

**Where this stands.** Sections 1 to 5 and 8: Home's sections follow the studio's order and meaning; the next lesson card comes right under the lead, and "Your lessons" is back as the last section. Section 6: the top of Home shows the app's name once (in the header) and leads with "Start tummy time". Section 7: the lead pills are centered and sized to their words; a browser test checks it at 360, 390 and 430 px, and at 200% text checks that each wrapped line stays centered. No data, routes or stored fields changed. Section 9: a second review's fixes (lesson row meta line styled again, Today's play button named "Start tummy time" like the lead, "up next" read out, a stricter order test). New words: "Start lesson", "Your lessons" and "See all lessons", all in `en.ts`.

## 1. What was built

| Change | Where |
|---|---|
| The studio's saved state, copied as-is with the studio's own field names, what each Home key means in the studio's code, and the places the app knowingly differs (`departures`) | `docs/design/studio-picks.json` |
| One exported list of Home's sections, in the studio's order | `apps/web/src/pages/home/order.ts` |
| Home draws Devin's lead, then each studio section in that order, each in a wrapper marked `data-studio="<key>"` | `apps/web/src/pages/Home.tsx` |
| The next lesson card in the studio's "stacked" form: picture on top, "Your next lesson · N min", title, progress dots, a Start lesson button | `apps/web/src/pages/home/NextLessonCard.tsx` |
| "Your lessons": four lesson rows around the next lesson, and "See all lessons" | `apps/web/src/pages/home/YourLessons.tsx` |
| Today's round play button (the studio's), which starts tummy time | `apps/web/src/pages/Home.tsx` |
| A test that reads the JSON and checks the list, the drawn order, and that each section is what the studio means by its key | `apps/web/src/pages/home/home-order.test.tsx` |
| A test that holds the five-tab bar to the file's `tabs` | `apps/web/src/design/studio-picks.test.tsx` |

## 2. Why this way

**Root cause: the picks were never in the repo, and the copy that was added had lost their meaning.** The first version of this chapter hand-copied the studio's order into a JSON file but read `hero` as "the two big actions" and `journey` as "the next lesson". In the studio's code `hero` is the next lesson card and `journey` is the "Your lessons" list. So Home put the next lesson at the bottom, the opposite of the studio, and the test passed, because it checked Home against a file whose keys meant something else. Section 8 has the fix. The lesson: copy a design tool's saved state as it is, with its own names, and copy what its names mean from its own code, then test the page against that.

**One list, used by the page and read by the test.** `HOME_ORDER` lives in its own file, so a test can import it without drawing the page. Home builds a `Record` of its four sections and draws them with `HOME_ORDER.map(...)`. Because the type is `Record<HomeSection, ReactNode>`, TypeScript fails if a section is added to the list but not built, or built but not in the list.

**Test what is drawn, and what it is.** Order alone was not enough: the old test sorted the sections by place and compared the keys, so a section with the wrong content under the right key still passed. Each section's wrapper now carries its key (`data-studio="hero"`), and the test checks each one by what a person meets in it: the next lesson card has its heading, its picture first and a "Start lesson" link to a lesson; Today has its heading and its play button to the timer; the call card links to "When to call"; "Your lessons" has its heading, "See all lessons" and one to four lesson rows. Before there is a plan, the next lesson card's place holds "Make it yours", which makes the plan.

**Checked that it can fail.** Drawn with the next lesson card at the bottom, both page tests fail. Drawn with the first version's meaning (next lesson content under `journey`), both fail too. With a wrong `tabs` list, the tab test fails.

**Tabs.** The five-tab bar (PR 93) is merged, so `tabsStatus` now says the bar matches, and `studio-picks.test.tsx` checks the bar's links, in order, against `tabs`. The file keeps the studio's own tab list (`studioTabs`) beside it, and a `departures` entry says why the app has "Lessons" for "Learn" and "When to call" for "Family".

**Keyboard order follows the page.** Tab moves through Home as it is drawn: the lead, the next lesson's Start, Today's play button, the "When to call" card, then "See all lessons" and the lesson rows.

## 3. Old -> new

`apps/web/src/pages/Home.tsx`, the order on the screen (with a plan):

```
first version of this chapter          ->  now
Start tummy time, Baby crying (hero)       Start tummy time, Baby crying (Devin's lead, not a studio key)
today                                      next lesson card (hero)
when to call card                          today, with its play button (today)
next lesson (journey)                      when to call card (call)
                                           Your lessons (journey)
```

`apps/web/src/pages/Home.tsx`, how they are drawn:

```
{HOME_ORDER.map((key) => <Fragment key={key}>{sections[key]}</Fragment>)}
  ->  <div className="home-lead" data-home-lead="">...</div>
      {HOME_ORDER.map((key) => <div key={key} data-studio={key}>{sections[key]}</div>)}
```

`apps/web/src/pages/home/order.ts`, the comment that says what each key is:

```
hero: the two big actions               ->  hero: the next lesson card
journey: the next lesson                ->  journey: "Your lessons", a short list of lesson rows
```

`docs/design/README.md`:

```
Home in the studio's saved order (the two big actions, today, when to call, then the next lesson)
  ->  Home leads with Start tummy time and Baby crying (Devin's decision), then the studio's
      saved order: the next lesson card, today, when to call, your lessons
```

## 4. Build it yourself

1. Save the design tool's state as JSON in the repo with its own field names, and copy what each name means from the tool's own code. Write any place the app knowingly differs as a `departures` entry: what, why, who decided.
2. Write the page's section order as one exported `as const` array, and make a type from it: `(typeof ORDER)[number]`.
3. In the page, build each section once in a `Record<ThatType, ReactNode>`, then draw them with `ORDER.map`, each in a wrapper with `data-studio={key}`.
4. In a test, read the JSON with `readFileSync` and `import.meta.dirname`. Check the array equals it. Then render the page, read the `data-studio` wrappers in page order, check the keys equal the saved order, and check each wrapper holds the content that key means.
5. Draw a section in the wrong place, or under the wrong key, and run the test to see it fail. Then put it back.

## 5. Run it

```
pnpm install --frozen-lockfile
pnpm build:shared
cd apps/web && npx vitest run src/pages/home/home-order.test.tsx src/design/studio-picks.test.tsx
pnpm --filter @tummy/web dev
```

Open Home at a phone size. Under "Start tummy time" and the Baby crying pill you see your next lesson card (or "Make it yours" before you set up a plan), then "Today" with its round play button, then the "When to call" card, then "Your lessons".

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

(Section 8 renames `.hero-actions` to `.home-lead` and `.btn--hero` to `.btn--lead`, because in the studio "hero" is the next lesson card. This section keeps the names it had when it was written.)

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

## 8. Fix: the studio's meaning, not only its order

**What the review found.** An independent review opened the studio's saved state and its code. The saved order is `["hero", "today", "call", "journey"]`, and in the studio's code `hero` is the next lesson card (photo, "Next lesson · N min", title, dots, Start), `today` is the Today card with its play button, `call` is the "When to call" card and `journey` is the "Your lessons" list. The first version of this chapter treated `hero` as the Start tummy time and Baby crying buttons and moved the next lesson to the bottom: the opposite of the studio. Its test passed, because it compared Home with a hand-copied JSON whose keys meant something else. And section 2 of the first version said chapter 31 "counted one section twice". That was not true: chapter 31 had the studio's order right (next lesson, today, when to call, journey); what it left out was "Your lessons".

**Devin's decisions that stand over the studio.** "Home header: logo plus 'TeleTummy' once." Lead with Start tummy time. Keep the Baby crying entry, small and centered. Both are in the JSON's `departures`, with why and who decided, so a reader can tell a decision from drift.

**What changed.**

- `studio-picks.json` is rebuilt from the studio's saved state (version 170): its own field names and values (`hero: "stacked"`, `cele: "toast"`, `header: "large"`, `order`, and the rest), what each Home key means in the studio's code (`homeSections`), the studio's tabs and the app's, an up-to-date `tabsStatus`, and `departures`.
- Home: the lead, then the next lesson card, Today (with the studio's round play button, named "Start tummy time" like the lead; see section 9), the "When to call" card, and "Your lessons".
- The next lesson card is one white card with the picture on top, the clay kicker "Your next lesson · 3 min", the title and goal, the dots with "N of M lessons done", and a "Start lesson" pill. Before, the whole card was one link with an arrow; the studio has a Start button, and a button that says what it does is clearer than a card that is secretly a link.
- "Your lessons" shows four lesson rows from the plan, keeping the next one in view, and "See all lessons". It reuses `LessonRow`, so done, up next, open and locked look and read as on the Lessons screen.
- The lead's class names no longer say "hero": `.hero-actions` is `.home-lead` and `.btn--hero` is `.btn--lead`.
- The lead pills' icon and words are one run of text (`.pill-label`), so when they wrap at large text every line is centered in the pill. Before, the icon was a flex item beside the words, so wrapped lines centered in what was left of the pill, a little off its middle. A hidden word joiner keeps each icon on the line of the word beside it.

### Old -> new

`docs/design/studio-picks.json`:

```
"homeOrder": ["hero", "today", "call", "journey"]   ->  "studio": { "preset": "sage", ..., "hero": "stacked", "cele": "toast",
(keys read as: hero = the two actions,                          "header": "large", "order": ["hero", "today", "call", "journey"], ... }
 journey = the next lesson)                              "homeSections": { "hero": "Next lesson", "today": "Today's tummy time",
                                                                           "call": "When to call the care team", "journey": "Your lessons" }
"tabsStatus": "Target, not yet the app..."            ->  "tabsStatus": "Matches the app. The five-tab bar (PR 93) is merged..."
(none)                                                ->  "departures": [lead by Devin's decision, name once in the header, tab words]
```

`apps/web/src/pages/Home.tsx`:

```
hero:    <div className="hero-actions">Start, Baby crying</div>   ->  hero:    <NextLesson /> (or "Make it yours" before a plan)
today:   <h2>Today</h2> ...                                       ->  today:   <h2>Today</h2> <a class="today-go" aria-label="Start tummy time"> ...
journey: <NextLesson /> (or "Make it yours")                      ->  journey: <YourLessons />
(lead drawn as the hero section)                                  ->  <div className="home-lead" data-home-lead=""> above the sections
<Fragment key={key}>                                              ->  <div key={key} data-studio={key}>
<Icon/> Start tummy time    (two flex items)                      ->  <span className="pill-label"><Icon/><NoBreak/>Start tummy time</span>
```

`apps/web/src/pages/home/NextLessonCard.tsx`:

```
<h2>Your next lesson</h2> <p>2 of 8 lessons done</p> <dots>     ->  <Illustration/> (picture on top)
<RouterLink to=lesson className="next-card__lesson">                  <h2>Your next lesson</h2> · 3 min
  <Illustration/> title, goal, minutes, (arrow)                       title, goal, <dots> 2 of 8 lessons done
</RouterLink>                                                         <Link appearance="primary">Start lesson</Link>
```

`apps/web/src/pages/home/home-order.test.tsx`:

```
sort marks found by name; compare keys with homeOrder   ->  read [data-studio] wrappers in page order; compare keys with
                                                            studio.order; check each wrapper holds what its key means;
                                                            check the lead comes first; check homeSections and departures
```

`apps/web/e2e-demo/hero-size.spec.ts`:

```
(none)  ->  at 200% text, at 360, 390 and 430 px: each line of Start tummy time and of the Baby crying pill
            (a box per line piece of each text node from Range.getClientRects, and a box per icon, grouped
            by line) is centered in its pill within 2 px; each pill is
            centered in the column and inside it; at 360 px at least one pill wraps, so the check measures
            wrapped lines; no sideways scroll
```

**A measuring gotcha.** The first try measured each line with one `Range` over the whole pill. CI failed it by 18 px at 360 px and 15 px at 430 px. That was the measure, not the layout: a Range's `getClientRects()` reports an element's own box only when its parent is not also in the range, so the label's block box came back and the icons inside it did not. A line that starts with an icon was measured from its first letter, off by half the icon and its gap: (24 + 12) / 2 = 18 px for Start at 200% text, (18 + 12) / 2 = 15 px for the arrow on Baby crying. The check now walks the pill: each text node's line pieces, plus each icon's own box.

### Run it

```
cd apps/web && npx vitest run src/pages/home src/design
pnpm build:demo
cd apps/web && npx playwright test -c playwright.demo.config.ts e2e-demo/hero-size.spec.ts --project=android
```

The browser checks run in CI. Open Home with `pnpm --filter @tummy/web dev`, set up a plan, and check the order: lead, next lesson card, Today, When to call, Your lessons. Then set the browser's text to 200% on a narrow window and check the lead pills' lines sit in the middle.

## 9. Fix: a second review round

**What the review found.**

- The first change took `.lesson-row__meta` out of the rule it shared with `.next-card__meta`, and nothing else styled it. `LessonRow` still uses it, so on the Lessons screen and in Home's "Your lessons" the minutes and the Done or Draft tag lost their gap, their wrapping and their muted color. No test saw it: the class was still on the page; it just had no rule.
- Today's round play button was named "Begin tummy time", the lead pill "Start tummy time", and the tab "Timer": one place, three names. WCAG 3.2.4 (consistent identification) asks for one name for one function. The two links on Home now share it; the tab keeps its short label "Timer" (the bottom bar is not this chapter's).
- The "up next" lesson row showed only by its clay ring. A screen reader heard nothing.
- The order test checked the four studio wrappers, but an extra or duplicate section drawn outside them would still pass.

**What changed, and why each way.**

- The rule is back as `.next-card__meta, .lesson-row__meta`. A new test, `src/pages/home/home-styles.test.ts`, reads `styles.css` as text (the way `styles.test.ts` does) and checks two things: both meta lines are a wrapping flex row with a gap in the muted color, and every `block__element` and `block--modifier` class that `LessonRow` and Home's files put on the page has a rule. The second check is the root-cause guard: it fails for any class dropped from a shared rule, not only this one. It failed on `lesson-row__meta` before the fix.
- Today's play button uses `en.home.startTummyTime`, and `todayStart` is gone from `en.ts`. Now two links on Home share the name "Start tummy time". Tests that meant the lead pill looked it up across the whole page, which in Playwright's strict mode fails when two elements match (its name match is a case-insensitive substring unless `exact`). Each such locator now looks inside `.home-lead`, so it still checks the lead pill, nothing weaker. `update.spec.ts` already took `.first()`, which is the lead pill, so it is unchanged.
- An up-next row carries `aria-current="step"`, so a screen reader says "current step" with it. The row's look and its `aria-current` come from one value (`upNext`), so they cannot disagree.
- The order test now names every child of Home's page. Apart from the h1, the corrected-age chip and the footer block, they must be exactly the lead and the four studio wrappers, in order; and every h2 on Home must sit inside the lead or a wrapper.

### Old -> new

`apps/web/src/styles.css`:

```
.next-card__meta {                    ->  .next-card__meta,
  display: flex; flex-wrap: wrap;         .lesson-row__meta {
  gap: var(--space-2);                      display: flex; flex-wrap: wrap;
  color: var(--color-text-muted);           gap: var(--space-2);
}                                           color: var(--color-text-muted);
                                          }
```

`apps/web/src/strings/en.ts` and `apps/web/src/pages/Home.tsx`:

```
todayStart: "Begin tummy time",                   ->  (removed)
<RouterLink ... aria-label={en.home.todayStart}>   ->  <RouterLink ... aria-label={en.home.startTummyTime}>
```

`apps/web/src/components/LessonRow.tsx`:

```
<RouterLink to=... className="lesson-row ...">     ->  const upNext = next && !done;
  (next && !done ? "lesson-row--next" : "")             <RouterLink to=... aria-current={upNext ? "step" : undefined}
                                                          className="lesson-row ..."> (upNext ? "lesson-row--next" : "")
```

Tests:

```
(none)                                          ->  home-styles.test.ts: meta lines styled; every BEM class on Home and lesson rows has a rule
home-order: today link named "Begin tummy time" ->  today link named "Start tummy time"; every link in main to /start-tummy-time is
                                                    named "Start tummy time" (and there are two)
home-order: [data-studio] keys in order         ->  also: page children, less h1, chip and footer, are exactly lead + four wrappers;
                                                    every h2 sits inside the lead or a wrapper
next-lesson.test: rows with the "next" look     ->  also: the same rows, and only those, carry aria-current="step";
                                                    Home's "Your lessons" checked too
App.test, e2e home/screens, demo, hero-size:    ->  the same locators, looked up inside .home-lead
  page.getByRole("link", {name: "Start tummy time"})
```

**Two things CI found on the first push of this round.**

- The demo size check failed at 360 and 430 px: "Start tummy time is at least 56 px tall", received 55.99999. The pill is 56 px (`min-height: 3.5rem`); the check measured it while the screen was still sliding in (`.page`, `page-in`), and a box measured part way through a slide comes back a hair off. Whether it passed was timing. The fix is in the measuring, not the number: `measure()` and `lines()` in `hero-size.spec.ts` first wait for every animation that will end to end (the same wait `e2e/axe.ts` makes before axe), so they measure the screen at rest. The 56 px floor is unchanged.
- CodeQL flagged the first `styled()` in `home-styles.test.ts`: it built a pattern from the class name and escaped only `-`. It now searches the selector as plain text (`indexOf`) and checks the next character is not more of a class name, so no pattern is built from the input at all.

```
measure(page, sel)  { return page.evaluate(...) }        ->  async measure(page, sel) { await settle(page); return page.evaluate(...) }
new RegExp(`\\.${cls.replace(/-/g, "\\-")}(?!...)`)       ->  prelude.indexOf(`.${cls}`) and the next character is not [\w-]
```

### Run it

```
cd apps/web && npx vitest run src/pages/home src/pages/next-lesson.test.tsx src/App.test.tsx
```

To see the root-cause guard work, take `.lesson-row__meta` out of its rule in `styles.css` and run `npx vitest run src/pages/home/home-styles.test.ts`: two checks fail, and the message names the class. The browser checks run in CI.

## Credits

No new library, asset or source.

Written with AI assistance. Waiting for review by Devin Ferrell.

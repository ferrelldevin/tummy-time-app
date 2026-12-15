# Home in the studio's saved order, with a test that holds it there, and a leaner top

Devin asked for the app to use the design studio's current settings. The studio's saved Home order is: the two big actions ("Start tummy time" and "Baby crying?"), then today's tummy time, then the "When to call" card, then the next lesson. Home was showing the next lesson second. This chapter moves it, and checks the studio's picks into the repo so a test can keep Home and the studio in step.

**Where this stands.** Sections 1 to 5: order only; every section keeps its words, links and tests. Section 6: the top of Home shows the app's name once (in the header) and leads with "Start tummy time"; unused greeting strings removed, no words added. No data, routes or stored fields changed.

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

**Tabs are not touched here.** The JSON file also records the studio's tab picks. Its `source` line says why the app keeps "When to call" where the studio has "Family" (the build plan needs it one tap from every screen) and keeps the word "Lessons" for "Learn". The tab bar is changed on its own branch, so this one adds no tab test.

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

**No dead words.** The four greetings ("Good morning", "Good afternoon", "Good evening", "Up in the night? You are doing great.") are no longer shown anywhere, so they and the `greeting()` function are gone. `home.intro` ("Pick what you need right now.") was already shown nowhere, so it went too. No words were added or changed. With a plan set up, the "Corrected age" line still sits above the two big actions; it is not a link or button, so "Start tummy time" is still the first stop after the skip link.

**Tests.** A new block in `home-order.test.tsx` checks what a person meets: there is exactly one h1, it is "TeleTummy" and screen-reader only; there is no greeting line; the part right after the h1 holds "Start tummy time", and that is the first link or button in the main area; the header still shows "TeleTummy" once; and axe finds no problems. With a plan, "Start tummy time" is still the first action. Run against the old Home, the first of these fails. The existing checks that Home has an h1 named "TeleTummy" that takes focus (`App.test.tsx`, `e2e/home.spec.ts`) still pass unchanged, which is the point: the heading is still there for the people who use it.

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
(none)                                          ->  .page > .page-heading.visually-hidden + * { margin-top: 0; }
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

Open Home at a phone size: the header shows the logo and "TeleTummy" once, and "Start tummy time" is the first thing under it. With a screen reader, the heading list still has one level 1 heading, "TeleTummy". Press Tab once to reach the skip link, Enter, then Tab: focus lands on "Start tummy time".

## Credits

No new library, asset or source.

Written with AI assistance and reviewed by Devin Ferrell.

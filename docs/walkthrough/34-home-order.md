# Home in the studio's saved order, with a test that holds it there

Devin asked for the app to use the design studio's current settings. The studio's saved Home order is: the two big actions ("Start tummy time" and "Baby crying?"), then today's tummy time, then the "When to call" card, then the next lesson. Home was showing the next lesson second. This chapter moves it, and checks the studio's picks into the repo so a test can keep Home and the studio in step.

**Where this stands.** Order only. Every section keeps its words, links and tests. No data, routes, strings or stored fields changed.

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

## Credits

No new library, asset or source.

Written with AI assistance and reviewed by Devin Ferrell.

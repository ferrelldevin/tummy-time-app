# The studio's look, part 2: tab bar, icons, dots, the done bar and Home

Part 1 (chapter 30) moved the design studio's colors, type, corners and depth into `tokens.css`. This chapter does the studio's layout picks: a floating pill tab bar, Phosphor icons that fill in for the tab you are on, progress dots, a short "Lesson done" bar, the next lesson's picture on top of its card, and Home in the studio's order.

**Where this stands.** Looks and layout only. No data, routes or stored fields changed. Every new string is in the string catalog.

## 1. What was built

| Change | Where |
|---|---|
| Phosphor icons (regular, and fill for the current tab); a new notebook icon for the Log tab | `apps/web/src/components/Icon.tsx`, `BottomBar.tsx` |
| The tab bar floats as a pill with a gap around it; the current tab gets a tinted pill, the filled icon and heavier words | `apps/web/src/styles.css` |
| Progress dots for lessons and for the steps of a guided lesson; past 12 it falls back to the old bar | `apps/web/src/components/Dots.tsx`, `pages/Lessons.tsx`, `pages/GuidedLesson.tsx` |
| A short "Lesson done" bar after a lesson is marked done | `apps/web/src/components/DoneToast.tsx`, `LessonView.tsx`, `GuidedLesson.tsx`, `strings/en.ts` |
| The next lesson card shows its picture on top (the studio's "stacked" hero) | `pages/home/NextLessonCard.tsx`, `styles.css` |
| Home gets a "When to call" card after Today, in the urgent red | `pages/Home.tsx`, `styles.css` |
| Tests for the dots, the done bar, the filled tab icon and the Home call card | `components/Dots.test.tsx`, `DoneToast.test.tsx`, `studio-layout.test.tsx` |

## 2. Why this way

**Copy the icon paths, do not add a package.** Phosphor is MIT licensed. Only the path data of the 20 icons the app uses is copied into `Icon.tsx`, with the license and version noted at the top. That keeps the bundle small (the size budget is checked in CI) and keeps the rule that nothing loads from outside our own server.

**Fill shows where you are, the words say it.** The current tab's icon switches to the fill weight and its label gets heavier. Color alone is not enough for people who do not see color well (WCAG 1.4.1), so shape and weight carry the same meaning. The link still gets `aria-current="page"` from React Router, which is what a screen reader announces.

**The pill stays in the page's flow.** A floating bar drawn on top of the page would cover the last thing on every screen. This one is still a normal block at the bottom of the layout, so content scrolls above it. The safe-area padding (the iPhone home bar) is written as three longhands because `styles.test.ts` reads them one by one; a shorthand broke that test, and the fix was to write the longhands, not to change the test.

**Dots are for the eye; words are for everyone.** The dots are `aria-hidden`. The text next to them ("Step 2 of 5", "3 of 6 lessons done") is what a screen reader reads, so nothing is said twice. Past 12 items, dots get too small to count, so the component draws the old bar instead. The current dot is a longer pill in the studio's peach. Peach fails text contrast, which is why chapter 30 kept it for decoration only; here it is decoration, next to a sage ring that meets 3 to 1.

**The done bar has its own words.** It first reused "Done. Nice work.", the done note's text. Two tests then found that text twice on the page. The bar is a different thing from the note, so it got its own catalog string, "Lesson done", instead of the tests being loosened. It is `aria-hidden`, because focus already moves to the done note, and it hides itself after 3.5 seconds. Its slide-up runs only under `prefers-reduced-motion: no-preference`.

**Safety first, then the studio's order.** The studio's Home order is next lesson, today, when to call, journey. The "Start tummy time" and "Baby is crying" actions stay at the very top above that order, because they are what a tired parent opens the app for. "When to call" also stays in the tab bar; the new Home card is a second way to it, in the urgent red, never the only one. The journey (the lesson map) stays on the Lessons tab, so Home does not repeat it.

**High-contrast mode.** Windows high-contrast mode removes background colors and shadows. The pill, the dots and the done bar each get a `forced-colors` rule with a system-color border, so they still show.

## 3. Old -> new

`apps/web/src/components/BottomBar.tsx`, the tab's icon:

```
<Icon name={item.icon} />                 ->  {({ isActive }) => (<>
<span className="bar-item__label">…         <Icon name={item.icon} filled={isActive} />
                                            <span className="bar-item__label">…</span></>)}
```

`apps/web/src/components/Icon.tsx`, how an icon is drawn:

```
hand-drawn 24 px line paths, stroke        ->  Phosphor paths on a 256 grid, fill currentColor,
                                               regular or fill weight
```

`apps/web/src/styles.css`, the bar:

```
.bottom-bar { background: surface;         ->  .bottom-bar { padding around a floating list }
  border-top: hairline; shadow-3 }             .bottom-bar ul { background: surface; radius-3;
                                                 shadow-3 plus a hairline ring }
```

`apps/web/src/pages/GuidedLesson.tsx`, step progress:

```
<div className="guided-progress__bar">     ->  <Dots done={n - 1} total={total} current={n - 1} />
```

`apps/web/src/pages/Home.tsx`, after Today:

```
(nothing)                                  ->  <RouterLink to="/when-to-call" className="calm-card call-card">
                                                 phone icon, "When to call", "Get help", arrow
```

## 4. Build it yourself

1. Pick the icons you use. For each, copy the `d` attribute from Phosphor's `regular` and `fill` SVG files into a map keyed by your own names. Draw `<svg viewBox="0 0 256 256" fill="currentColor">` with that path.
2. Give the icon a `filled` prop. In the tab bar, React Router's `NavLink` takes a function as its children; it gets `isActive`, which you pass on.
3. Move the bar's background, corners and shadow from the outer `<nav>` to the inner `<ul>`, and give the `<nav>` padding, so the list floats.
4. Write `Dots` as a list of `<span>`s: done, current and the rest, each with its own class. Hide it from screen readers and keep the text label beside it. Return the old bar when `total > 12`.
5. Write `DoneToast` as a small fixed bar with a `setTimeout` that hides it, cleared when the component unmounts. Put its slide in a reduced-motion media query.
6. Add a test for each: the dot counts, the bar going away, the filled icon on the current tab, the Home link to `/when-to-call`, and an axe run on Home.

## 5. Run it

```
pnpm install --frozen-lockfile
pnpm build:shared
cd apps/web && npx vitest run src/components/Dots.test.tsx src/components/DoneToast.test.tsx src/components/studio-layout.test.tsx
pnpm --filter @tummy/web dev
```

Open the app at a phone size. The tab you are on shows a filled icon in a tinted pill. Open a guided lesson: the dots move as you go. Mark a lesson done: "Lesson done" slides up and goes away.

## Credits

Icons: Phosphor Icons 2.1.1, MIT License, Copyright (c) 2023 Phosphor Icons. See `CREDITS.md`.

Written with AI assistance and reviewed by Devin Ferrell.

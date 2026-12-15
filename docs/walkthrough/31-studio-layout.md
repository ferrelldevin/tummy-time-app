# The studio's look, part 2: tab bar, icons, dots, the done bar and Home

Part 1 (chapter 30) moved the design studio's colors, type, corners and depth into `tokens.css`. This chapter does the studio's layout picks: a floating pill tab bar, Phosphor icons that fill in for the tab you are on, progress dots, a short "Lesson done" bar, the next lesson's picture on top of its card, and Home in the studio's order.

**Where this stands.** Looks and layout only. No data, routes or stored fields changed. Every new string is in the string catalog.

## 1. What was built

| Change | Where |
|---|---|
| Phosphor icons (regular, and fill for the current tab); a new notebook icon for the Log tab | `apps/web/src/components/Icon.tsx`, `BottomBar.tsx` |
| The tab bar floats as a pill with a gap around it; the current tab gets a tinted pill, the filled icon and heavier words | `apps/web/src/styles.css` |
| Progress dots for lessons and for the steps of a guided lesson; past 12 it falls back to the old bar | `apps/web/src/components/Dots.tsx`, `pages/Lessons.tsx`, `pages/GuidedLesson.tsx` |
| A short "Lesson done" bar after a lesson is marked done, placed just above the tab bar at whatever height the bar is | `apps/web/src/components/DoneToast.tsx`, `LessonView.tsx`, `GuidedLesson.tsx`, `strings/en.ts` |
| The next lesson card shows its picture on top (the studio's "stacked" hero) | `pages/home/NextLessonCard.tsx`, `styles.css` |
| Home gets a "When to call" card after Today, its phone icon on the urgent red | `pages/Home.tsx`, `styles.css` |
| Tests for the dots, the done bar (alone and inside a guided lesson), the tab bar sharing its height, the filled tab icon and the Home call card | `components/Dots.test.tsx`, `DoneToast.test.tsx`, `studio-layout.test.tsx`, `BottomBar.test.tsx`, `pages/GuidedLesson.test.tsx` |

## 2. Why this way

**Copy the icon paths, do not add a package.** Phosphor is MIT licensed. Only the path data of the 16 icons the app uses is copied into `Icon.tsx`, with Phosphor's copyright and MIT license text at the top. MIT asks for that notice with any copy, so a mention in `CREDITS.md` alone is not enough. The build drops comments, so the same notice also ships with the app as `public/licenses/phosphor-icons-MIT.txt`. That keeps the bundle small (the size budget is checked in CI) and keeps the rule that nothing loads from outside our own server.

**Fill shows where you are, the words say it.** The current tab's icon switches to the fill weight and its label gets heavier. Color alone is not enough for people who do not see color well (WCAG 1.4.1), so shape and weight carry the same meaning. The link still gets `aria-current="page"` from React Router, which is what a screen reader announces.

**The pill stays in the page's flow.** A floating bar drawn on top of the page would cover the last thing on every screen. This one is still a normal block at the bottom of the layout, so content scrolls above it. The safe-area padding (the iPhone home bar) is written as three longhands because `styles.test.ts` reads them one by one; a shorthand broke that test, and the fix was to write the longhands, not to change the test.

**Dots are for the eye; words are for everyone.** The dots are `aria-hidden`. The text next to them ("Step 2 of 5", "3 of 6 lessons done") is what a screen reader reads, so nothing is said twice. Past 12 items, dots get too small to count, so the component draws the old bar instead. The current dot is a longer pill in the studio's peach. Peach fails text contrast, which is why chapter 30 kept it for decoration only; here it is decoration, inside a terracotta ring (`--color-accent`) that meets 3 to 1.

**The done bar has its own words.** It first reused "Done. Nice work.", the done note's text. Two tests then found that text twice on the page. The bar is a different thing from the note, so it got its own catalog string, "Lesson done", instead of the tests being loosened. It is `aria-hidden`, because focus already moves to the done note, and it hides itself after 3.5 seconds. Its slide-up runs only under `prefers-reduced-motion: no-preference`.

**Place the done bar from the tab bar's real height.** The first version sat a fixed 6.5rem up. The review found that on a narrow phone or with larger text, "When to call" wraps and the tab bar grows, so the done bar sat on it; on a short screen the bar shrinks and the done bar floated mid-page. Now `BottomBar` measures itself with a `ResizeObserver` and shares the height as `--bar-height`, and the done bar sits just above that. The done note also gets `scroll-margin-bottom`, so when focus moves to it, the browser scrolls it clear of the done bar (WCAG 2.4.11, focus not hidden).

**One change in the long-lesson bar.** Past 12 steps, the bar now shows the steps before the one you are on (step 5 of 14 shows 4 of 14 done), where the old bar counted the step you are on. The dots do the same for 12 or fewer, with the current dot marking where you are.

**Safety first, then the studio's order.** The studio's Home order is next lesson, today, when to call, journey. The "Start tummy time" and "Baby is crying" actions stay at the very top above that order, because they are what a tired parent opens the app for. "When to call" also stays in the tab bar; the new Home card, with its phone icon on the urgent red, is a second way to it, never the only one. The journey (the lesson map) stays on the Lessons tab, so Home does not repeat it.

**The gap around the pill is in px, so large text keeps two tabs to a row.** The phone-size demo check at 200% text on a 320 px wide phone failed on the first try. With the gap and padding in rem, they doubled with the text, so only one tab fit per row; four rows of tabs left the lesson list too little height and the bar covered the row the test tapped. The old bar fit two tabs per row. A review worked out the cause: the first fix only changed the short-screen rule, and a media query's `rem` is the browser's own text size, not the page's, so text the page doubles never triggers it. The gap is now in px (it does not need to grow with the text), the tabs' minimum height is the tap target again (2.8125rem: 45 px, or 90 px at 200%), and two tabs fit per row at 200%.

**Short screens go back to a flat strip.** On a short screen (a phone on its side, or a browser set to large text), the bar drops the pill and is the slim strip along the edge it was before, so the content keeps the height. In Windows high-contrast mode the strip keeps only its top line.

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
.bottom-bar { background: surface;         ->  .bottom-bar { 4 to 10 px (plus insets) around a floating list }
  border-top: hairline; shadow-3 }             .bottom-bar ul { background: surface; radius-3;
                                                 shadow-3 plus a hairline ring }
```

`apps/web/src/styles.css`, the bar on a short screen (`max-height: 30rem`):

```
the pill, a little slimmer                 ->  the flat strip: no gap around it, no pill padding,
                                               a top line, rows one tap target tall
```

`apps/web/src/pages/GuidedLesson.tsx`, step progress:

```
<div className="guided-progress__bar">     ->  <Dots done={n - 1} total={total} />
```

`apps/web/src/pages/Home.tsx`, after Today:

```
(nothing)                                  ->  <RouterLink to="/when-to-call" className="calm-card call-card">
                                                 phone icon, "When to call", "Talk to your baby's care team.", arrow
```

`apps/web/src/pages/Lessons.tsx`, lesson progress:

```
<div className="progress"><div className=   ->  <Dots done={value} total={max} />
  "progress__fill" style={…pct} /></div>
```

`apps/web/src/pages/home/NextLessonCard.tsx`, the stacked hero:

```
picture | text (title, goal, time) | arrow   ->  picture on top, then <span className="next-card__body">
                                                text and arrow in one row </span>
```

`apps/web/src/pages/LessonView.tsx` and the guided lesson's finish screen, after the done note:

```
(nothing)                                  ->  {justDone ? <DoneToast /> : null}
```

`apps/web/src/strings/en.ts`, under `lessons`:

```
(nothing)                                  ->  doneToast: "Lesson done",
```

`apps/web/src/components/BottomBar.tsx` and `styles.css`, where the done bar sits:

```
.done-toast { bottom: calc(6.5rem + inset) }  ->  BottomBar sets --bar-height from a ResizeObserver;
                                                .done-toast { bottom: calc(var(--bar-height) + space-2) }
```

`apps/web/src/styles.css`, the done note:

```
.done-note { display: flex; …            ->  .done-note { scroll-margin-bottom: 5rem; display: flex; …
```

`apps/web/src/components/Icon.tsx`, the top of the file:

```
a comment naming MIT and the version       ->  Phosphor's copyright and the MIT text; the same text
                                               also ships as public/licenses/phosphor-icons-MIT.txt
```

## 4. Build it yourself

1. Pick the icons you use. For each, copy the `d` attribute from Phosphor's `regular` and `fill` SVG files into a map keyed by your own names. Draw `<svg viewBox="0 0 256 256" fill="currentColor">` with that path.
2. Give the icon a `filled` prop. In the tab bar, React Router's `NavLink` takes a function as its children; it gets `isActive`, which you pass on.
3. Move the bar's background, corners and shadow from the outer `<nav>` to the inner `<ul>`, and give the `<nav>` padding in px, so the list floats and the gap does not grow with the text.
4. Write `Dots` as a list of `<span>`s: done, current and the rest, each with its own class. Hide it from screen readers and keep the text label beside it. Return the old bar when `total > 12`.
5. Write `DoneToast` as a small fixed bar with a `setTimeout` that hides it, cleared when the component unmounts. Put its slide in a reduced-motion media query. Have `BottomBar` measure its own height with a `ResizeObserver` and set `--bar-height` on the root element, and set the done bar's `bottom` from it.
6. Add a test for each: the dot counts, the bar going away, the filled icon on the current tab, the Home link to `/when-to-call`, and an axe run on Home.

## 5. Run it

```
pnpm install --frozen-lockfile
pnpm build:shared
cd apps/web && npx vitest run src/components/Dots.test.tsx src/components/DoneToast.test.tsx src/components/studio-layout.test.tsx src/components/BottomBar.test.tsx src/styles.test.ts
pnpm --filter @tummy/web dev
```

Open the app at a phone size. The tab you are on shows a filled icon in a tinted pill. Open a guided lesson: the dots move as you go. Mark a lesson done: "Lesson done" slides up and goes away.

## Credits

Icons: Phosphor Icons 2.1.1, MIT License, Copyright (c) 2023 Phosphor Icons. See `CREDITS.md`.

Written with AI assistance and reviewed by Devin Ferrell.

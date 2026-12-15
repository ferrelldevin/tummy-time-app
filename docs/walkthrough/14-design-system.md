# The design pass: a design system with taste

This chapter covers the visual design pass on top of everything before it. Chapter 2 built the frame (tokens, components, checks) with a first-choice look. This pass keeps that frame and gives it a real design: a palette with intent, a second typeface for headings, one scale each for shape, depth and motion, a cohesive illustration set, a brand mark, and a lesson "journey". Read chapter 2 first. Section 5 tells you how to run it. The short reference for later is `docs/design/README.md`.

**Where this stands.** Merged into `main` (pull request 59) after Devin's review, with a follow-up set of review fixes on the `claude/design-fixes` branch (section 2, "Fixes after review"). Checked by lint, type check, unit tests with axe (contrast included through the token test), the production and demo builds, and the size checks. **Not yet seen on a real phone, or with a screen reader, by a person.** The machine it was built on has no browser, so the browser tests (and their screenshots and axe-with-contrast runs) run only in CI. **The four PNG app icons are still the old drawing in the old teal**: `pnpm icons` needs Playwright's Chromium, which that machine does not have, so they still have to be re-rendered and committed on a computer that has it (section 5). The favicon SVG already shows the new mark.

## 1. What was built

| Piece | Where | Has it run? |
|---|---|---|
| New palette, day and night; urgent red split into its own token | `apps/web/src/design/tokens.css` | Yes: `tokens.test.ts` checks every pair |
| New contrast pairs (sunken well, clay, urgent) | `apps/web/src/design/tokens.test.ts` | Yes |
| Radius, elevation, display type and motion scales | `tokens.css` | Yes: build; look not yet seen in a browser |
| Fraunces for headings, self-hosted and cut down | `apps/web/src/design/fonts/`, `CREDITS.md` | Yes: build, precache check |
| Every component and screen restyled on the new tokens | `apps/web/src/styles.css` | Yes: unit tests with axe; look not yet seen in a browser |
| The plan as a journey, and the next lesson lifted | `styles.css`, `LessonRow.tsx` (`next`), `Lessons.tsx`, `YourPlan.tsx` | Yes: page tests with axe |
| Photo frame that falls back to the drawing | `components/PhotoSlot.tsx`, used in `LessonView.tsx` | Yes: its own tests with axe |
| Illustration house rules (backdrop, blush, a light color that dims at night) | `components/Illustration.tsx` | Yes: unit tests; look not yet seen |
| Brand mark and icon drawing | `components/BrandMark.tsx`, `public/icons/icon.svg` | SVG yes; PNGs not re-rendered |
| Style guide shows the whole system | `pages/Styleguide.tsx`, `pages/styleguide.css` | Yes: build and leak check |
| Theme colors in the manifest and page head | `public/manifest.webmanifest`, `index.html` | Yes: `manifest.test.ts` |

## 2. Why this way

- **A palette with intent, not a pile of colors.** The old background was a cool green-grey. A warm paper color reads as calm and homely and makes white cards lift without heavy shadows. Night-teal stays the one action color, so "tap here" always looks the same. One clay accent marks small things (the next lesson, today's bar). Sage and lilac are tints for grouping and drawings only. Fewer colors used with discipline is what makes a design look made rather than assembled.
- **The urgent red gets its own token.** Before, `--color-accent` was the "When to call" red. A design wants an accent that is warm and friendly; an emergency wants a color that means one thing. Mixing the two would teach parents that red is decoration. So `--color-urgent` (crimson) is used by "When to call" alone, and `--color-accent` is now the clay. The clay and the crimson are close in brightness, so the rule is: clay never fills a button; it stays a ring, a line, an icon or a label.
- **Night is designed, not inverted.** At 3 AM, black with bright white text glares. The night theme uses deep blue-green surfaces and a warm off-white for text, like paper under a lamp. The drawings dim a little so they never shine brighter than the words.
- **Two typefaces, each with one job.** Atkinson Hyperlegible Next was chosen for readers with low vision, so it keeps every word a caregiver reads or taps. A heading face adds warmth and hierarchy. Fraunces is a soft, old-style serif with a "Soft" axis that rounds its corners: friendly without being cartoonish, and free (SIL Open Font License).
- **Cut the font down instead of shipping all of it.** The full latin file is about 120 KB with four axes. The app needs one Soft setting, no Wonky letters and weights 400 to 700, so those were fixed with fontTools. The result is about 60 KB and keeps optical sizing, which lets a 34 px title use finer detail than a 20 px heading. It is served from our own server, like Atkinson; no font ever comes from another site.
- **One scale for each kind of value.** Four radii, three shadows, seven spaces. When every card uses the same corner and the same shadow, screens look like one product. Shadows are tinted warm brown, because grey shadows on cream paper look dirty.
- **The journey the client liked, without new markup.** The lesson map works as a picture: a path you walk. The plan list now draws a trail through the drawings, in the gap between rows, with CSS alone. A link of the trail turns solid teal when the lesson above it is done (`li:has(> .lesson-row--done) + li::before`). The next lesson is lifted with a clay ring. All of it is decoration; the order, the "Done" tags and the lock words still carry the meaning, so nothing extra is read out.
- **A photo slot that never shows a broken image.** The client will send real photos later. `PhotoSlot` shows the drawing until there is a photo, and again if the photo fails to load, in the same frame. The page never jumps and never shows a broken image icon. A drawing standing in for a photo that failed carries the photo's alt text, so a screen reader still hears what the picture means; a new photo gets a fresh try.
- **Illustrations as one set.** The poses did not change, because the picture-sort exercise depends on them. What changed is what makes them a family: the same window light behind every scene, a touch of blush on every face, and the same stroke rules. Moons and sparkles used the surface color, which turns dark at night; they now use `--color-ill-light`, which stays light but dims.
- **Prefer CSS over new props.** Another session is rebuilding the sign-in screens at the same time. Because those screens use the shared components, they pick up the new look without a single change. The only new prop is `next` on `LessonRow`, and it is optional, so every old call still works.

**Fixes after review.** A review after the merge found that the window light broke the moon in the `calm` and `crib` scenes. The crescent was a light disc with a second disc in the background tint painted over it; once the window light brightened that corner, the cover disc showed as a dark patch (worst at night). The root cause was drawing a shape by painting the background over it, so the moon is now one crescent path (`Moon` in `Illustration.tsx`), and `Illustration.test.tsx` checks that no scene paints its background tint on anything but the background. The same review added contrast pairs the screens draw (the white check on the green badge, muted text and links on the "When to call" tint) and tests that only the plan's next lesson, never a done one, gets the lifted "next" look.

## 3. Each step, in order

1. **Read the frame.** The tokens, the contrast test, the components, every screen, and which tests pin a visual detail (the night background color in the demo browser test, the 3 px focus ring, the 88 px timer button, the spinner's animation name).
2. **Design the palette on paper first.** Write each color with its job. Then compute every pair with the same formula as `contrast.ts` before touching the file (a ten-line Node script is enough).
3. **Write the tokens.** New values, new tokens (`--color-surface-sunk`, `--color-urgent`, `--color-on-urgent`, `--color-ill-blush`, `--color-ill-leaf`, `--color-ill-light`, the radius, shadow, type and motion scales).
4. **Add the new pairs to the contrast test.** Only added; nothing removed or loosened. Run it.
5. **Make the font.** `npm pack` the Fontsource package into an empty folder, fix the axes with fontTools, copy the woff2 and its license into `design/fonts/`, add a line to `CREDITS.md`.
6. **Rebuild `styles.css` on the new tokens.** Keep every class name and every layout guard (200% text, 44 px targets, nothing sideways). Change the look only.
7. **Add the journey.** One class on the plan lists and the optional `next` prop on `LessonRow`.
8. **Add `PhotoSlot` with its tests**, then use it for the lesson hero.
9. **Give the illustrations their house rules.**
10. **Draw the brand mark on a 40-unit grid**, art inside the middle 60%, and write `icon.svg` as the same drawing at 12.8 times, so one drawing works as a favicon, a home screen icon and a maskable icon.
11. **Follow the new colors everywhere they are copied**: the manifest, the `theme-color` tags, the icon color test (it now also allows the moon's peach), and the demo browser test that reads the night background.
12. **Show it all in the style guide**, then run every check (section 5).
13. **Critique it.** Check each screen against the rules in `docs/design/README.md`: hierarchy, rhythm, contrast, consistency, empty, loading and error states, night theme, 200% text. Three things changed after this step: a bigger "Baby crying" icon was put back to its old size because it took room from the words at 200% text; two text-rendering resets were removed because they make text thinner or remove tap feedback; the journey trail was made thinner.

### Decisions worth understanding

**Why does the test parse hex values?** Because a test that reads the real file cannot drift from it. If you write `rgb()` in `tokens.css`, the test cannot see it, and an unchecked color can slip in. That is why the rule is "6-digit hex only".

**Why is a heading font not a risk for low-vision readers?** Headings are large (20 px and up, 68 px at 200% text) and short. Atkinson still sets every sentence, label and number.

**Why `:has()` for the "When to call" panel?** The emergency card is built from the shared `Card`. Styling `.card:has(.emergency-line)` gives it the urgent edge without changing the markup that the "When to call" tests protect. A browser without `:has()` shows a plain card, which is still correct.

**Why are the PNG icons not in this change?** `scripts/render-icons.mjs` draws them with Playwright's Chromium, and this machine has none. The SVG and the mark are done; the PNGs must be rendered where Chromium exists, and committed.

## 4. Build it yourself

- **A token and its test.** Add `--color-example: #777777;` to `tokens.css`, add `["--color-example", "--color-surface"]` to `textPairs` in `tokens.test.ts`, and run `pnpm test`. Read why it fails (about 4.4, under 4.5). Darken it until it passes, then remove both lines.
- **A trail with CSS only.** Make a list with `gap: 24px`, give each `li + li` a `::before` that is `position: absolute; bottom: 100%; height: 24px; border-left: 4px dotted`. Then add `li:has(.done) + li::before { border-left-style: solid; }`. You now have a progress trail with no JavaScript.
- **Cut a variable font.** Follow "How the Fraunces file was made" in `docs/design/README.md` as it stood before chapter 30 (`git show 7f28782:docs/design/README.md`); Fraunces was later replaced by Nunito. Try `SOFT=0` and `SOFT=100` and compare the letters.
- **Try to break it.** Change `--color-accent` in the day block to `#c26a3a` and run `pnpm test`: the clay fails on paper. Put it back.

## 5. How to run it

Runs in: a terminal, in the repo folder

```bash
git checkout claude/design-system
pnpm install
pnpm lint
pnpm typecheck
pnpm test
pnpm build
pnpm build:demo
pnpm check:size
```

To look at it:

```bash
pnpm dev
```

Then open `http://127.0.0.1:5173` in a browser with a phone-sized window.

1. **Home.** The greeting, the big "Start tummy time" button with its round icon badge, the lilac "Baby crying?" card.
2. **Getting started, then Lessons.** The plan is a journey: a dotted trail through the drawings, the next lesson lifted with a clay ring. Mark a lesson done and see the trail turn solid.
3. **A lesson.** The drawing in its photo frame, the key point as a pull quote, numbered steps.
4. **When to call.** The emergency line in its own urgent panel.
5. **Night.** Turn on dark mode in the browser's developer tools (Rendering, "prefers-color-scheme: dark"). Check the same screens.
6. **Reduced motion.** In the same panel, set "prefers-reduced-motion: reduce". Nothing should move.
7. **Bigger text.** Raise the browser's default font size to double. Nothing should scroll sideways.
8. **Style guide.** Open `http://127.0.0.1:5173/styleguide` to see every token, both typefaces, the shapes, the mark and every drawing.

Then the browser tests and the icons, on a computer with Playwright's Chromium:

Runs in: the same terminal

```bash
pnpm icons
pnpm test:e2e
pnpm test:e2e:demo
```

`pnpm icons` rewrites the four PNG files in `apps/web/public/icons/`; commit them.

## Check yourself

1. Why does "When to call" use `--color-urgent` instead of `--color-accent`, and what rule keeps the clay from being mistaken for it?
2. The trail between lessons is drawn without any JavaScript. Which selector makes a link solid, and why is it safe for screen readers that the trail is only decoration?
3. What does `font-optical-sizing: auto` do with the Fraunces file, and why keep that axis when others were fixed?
4. What does `PhotoSlot` show when a photo fails to load, and why does that matter for a tired parent?

## What is still open after this pass

- **See it in a real browser.** Run the browser tests (`pnpm test:e2e`, `pnpm test:e2e:demo`) and look at every screen, day and night, at 320 px and 200% text. The look was designed and checked by reading the code, not by eye.
- **Re-render the PNG icons** with `pnpm icons` and commit them. Until then the home screen icons show the old drawing and the favicon shows the new one.
- **A person's review**: a screen reader pass on Home, Lessons and "When to call", and a look on a real phone in a dark room.
- **The client's own logo, colors or photos** replace the stand-ins when they arrive: the mark in `BrandMark.tsx` and `icon.svg`, photos through `PhotoSlot`, colors in `tokens.css` (the contrast test runs again).
- **Home repeats the app name**: the header shows the wordmark and the page title is also the app name. A title in the caregiver's words would read better; that is a wording decision for the team, so it is left as it is.

Written with AI assistance. Waiting for review by Devin Ferrell.

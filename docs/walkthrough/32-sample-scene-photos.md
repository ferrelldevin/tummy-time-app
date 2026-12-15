# Sample photos for the scenes, with the drawings as a safety net

Until now every picture in the app was a flat drawing made in code. The client wants pictures caregivers can connect with. This chapter puts eight generated sample photos into the app so she can judge them on her own phone, without losing the drawings.

**Where this stands.** Pictures only. No data, routes, lesson files or stored fields changed. See ADR 0020.

## 1. What was built

| Change | Where |
|---|---|
| A list of which scenes have a photo (nine of twelve; `tubes` for lesson 4e was added on Dec 15) | `apps/web/src/components/scenePhotos.ts` |
| `Illustration` shows the photo for a listed scene, the drawing for the rest, and the drawing if the photo fails to load | `apps/web/src/components/Illustration.tsx` |
| The old SVG renderer kept as `Drawing`, used by the style guide and as the fallback | same file, `pages/Styleguide.tsx` |
| A client photo that fails falls back to the drawing, not to a sample photo | `components/PhotoSlot.tsx` |
| `media()` moved to its own file, so `Illustration` can use it without importing the video component | `apps/web/src/media.ts` |
| Photo frame rule: crop to fill, never stretch; the lap photo is shifted up to keep a face in wide frames | `apps/web/src/styles.css` |
| Picture sorts always show drawings | `pages/GuidedLesson.tsx` |
| "Ready to play" thumbnail moved from `calm` (a crying baby now) to `mat` | `content/lessons/cues-ready-to-play.md` (version 2) |
| The photos, two widths each, in WebP | `apps/web/public/media/scenes/` |
| Tests for the photo, its fallback, the scenes that stay drawn, and axe | `components/Illustration.test.tsx`, `PhotoSlot.test.tsx`, `pages/GuidedLesson.test.tsx`, `pages/Lessons.test.tsx` |

## 2. Why this way

**One switch, every screen.** About a dozen places show a scene (Home, the lesson list, lesson screens, the crying coach). Changing `Illustration` once reaches all of them. Emptying the list in `scenePhotos.ts` puts the drawings back everywhere.

**Some scenes stay drawn on purpose.** Two scenes show a baby asleep on its tummy, as a "not like this" example. A drawing makes the point; a lifelike photo of it would look like advice. The turtle guide is a character, not a home scene.

**A broken image never shows.** The `<img>` has an `onError` handler. If the file cannot be loaded (offline, or deleted), the component remembers which scene failed and draws the SVG instead, with the same alt text. It remembers the scene, not just "failed", so moving to another scene tries its photo again.

**Small files, loaded late.** `srcset` lets a phone pick the 480 or 960 pixel file. `loading="lazy"` waits until the picture is near the screen. They are WebP, about a third the size of a JPEG of the same quality. They are not in the offline cache, so a phone's first download stays small; offline, the drawings show.

**Picture sorts stay drawn.** In a sort, the caregiver says which picture is play and which is sleep. The unsafe-sleep pictures must stay drawings, so if the safe ones were photos, the odd one out would give the answer away. The sort screen always uses `Drawing`.

**The right picture for the words.** The `calm` photo shows a parent soothing a crying baby. That fits the crying lessons and the crying coach, but not "Ready to play", which used the same scene as its thumbnail. That lesson now uses `mat` (an awake baby on a mat); its version went up from 1 to 2, as the content lock requires.

**Small thumbnails download the small file.** The lesson list passes `sizes="4.5rem"`, so a phone picks the 480 pixel file for its 72 pixel picture.

**Tests changed honestly.** Old tests that checked a drawing on the `mat` scene now use `guide`, which has no photo, so they still check the drawing. New tests check the photo on `mat`. The "hostile lesson text" test used to say "no `<img>` at all"; it now says "no `<img>` except the scene photo, and no `onerror` attribute anywhere", which is the real rule.

## 3. How it was checked

- `pnpm lint`, `pnpm typecheck`, `pnpm test` (all web tests, with axe), `pnpm build`, `pnpm check:size`, `pnpm build:demo`.
- Each photo cropped to a wide frame (2 to 1; the next-lesson card is wider still, 16 to 7, and the lap photo is shifted up for it) and looked at, to make sure no face or baby is cut off.
- An independent review (a second AI reviewer, not the writer) found five things, all fixed before merge: the photo rule overrode two frame shapes; picture sorts mixed photos and drawings; one test had moved off a photo scene; the "Ready to play" lesson showed a crying baby; the review notes still called the sort pictures drawings only.
- The public demo is to be looked at on a phone-sized window once it is rebuilt.

## 4. Words to know

| Word | Meaning |
|---|---|
| WebP | An image format that is smaller than JPEG for the same quality |
| `srcset` | A list of the same picture at different widths; the browser picks one for the screen |
| Lazy loading | Waiting to download a picture until it is about to be seen |
| Fallback | What shows when the first choice cannot |

Written with AI assistance and reviewed by Devin Ferrell.

## Adding a ninth scene: lesson 4e (Dec 15)

Lesson 4e (tubes and oxygen) showed the `idea` photo, a healthy baby with no tubes, so the picture did not match the lesson. `idea` is shared with two other lessons, so 4e got its own scene instead of a swap.

1. Write the safety checks first. The photo must show an awake, watched baby on a firm, flat mat (the lesson's own first line), face and nose clear, a nasal cannula with its prongs taped at the cheeks, and the oxygen tube in plain view, running away from the baby, not around the neck or arms and not under the body. Sources: AAP "Back to Sleep, Tummy to Play", the Royal Women's Hospital home oxygen sheet, Children's Minnesota oxygen safety at home.
2. Generate with the same tool and style line as the other eight (Figma AI, gemini-3.1-flash-image). Check the full-size image by eye against every check; reject anything that fails. Two were rejected: a sofa version whose tube did not run anywhere real, and a first mat version where a second strand of tubing ran under the ear toward the neck (caught by the independent review). Zoom in on the face and neck at full size; the 960 px export hides details like that.
3. Add the name to the three scene lists that must agree: `Scene` in `Illustration.tsx`, `illustrationNames` in `packages/shared/src/content.ts`, and the test's `allScenes`. TypeScript then refuses to build until the new scene has a fallback drawing in the `scenes` record.
4. Save two widths (`tubes-480.webp`, `tubes-960.webp`), list the scene in `scenePhotos.ts`, and give it a focal point in `styles.css` (`55% 60%`) so the 16:7 card keeps the baby whole and the square frames keep the baby's feet.
5. Point the lesson's `illustration` and intro `picture` at `tubes`, then run `pnpm content:versions` so the lesson's version goes up.

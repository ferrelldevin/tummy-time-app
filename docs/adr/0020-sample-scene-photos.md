# 0020: Sample photos for the everyday scenes, with the drawings kept as the fallback

Status: Accepted for the demo, for the client to look at. The client decides at the next call whether to keep generated photos or to send real ones.

## Context
- The client said the app's pictures looked "AI". Devin clarified (Dec 14) that she meant the flat SVG placeholder drawings: she wants pictures caregivers can connect with. Generated photos are fine if the quality is there, they are legal to use, and she approves them; if she does not, we find another option.
- ADR 0017 gave lesson screens a `photo` field for the client's own photos. None has arrived yet, and the field needs a caption string per photo.
- Some scenes must never be lifelike: `mat-asleep` and `chest-asleep` show a baby asleep on its tummy, the very thing the lessons warn against.

## Decision
- **A scene can have a sample photo.** `apps/web/src/components/scenePhotos.ts` lists nine scenes (`welcome`, `mat`, `chest`, `lap`, `calm`, `crib`, `path`, `idea`, and `tubes`, added Dec 15 for lesson 4e). `Illustration` shows that scene's photo where one is listed, and its drawing otherwise. Almost every place that already shows a scene picks the photo up, with no change at the call site; the two exceptions are the picture sort and the style guide, which always show drawings (below).
- **The drawings stay.** The old SVG renderer is now `Drawing`. It is shown for the three scenes with no photo (`mat-asleep`, `chest-asleep`, `guide`), in the style guide, and whenever a photo cannot be loaded (offline, or a missing file), with the same alt text. A client photo in a `PhotoSlot` that fails falls back to the drawing, never to the sample photo, so one family is never swapped for another.
- **Small, local files.** Each photo is a WebP in two widths (480 and 960 pixels, about 15 to 60 KB each) in `apps/web/public/media/scenes/`, served from our own server, with `srcset`, `loading="lazy"` and `decoding="async"`. They are decorative (`alt=""`) unless the caller passes alt text, the same rule as the drawings.
- **Picture sorts stay drawn.** A sort asks caregivers to tell play from sleep by the picture. The asleep-on-tummy pictures must stay drawings, so if the safe ones were photos the style would give the answer away. The sort screen always uses `Drawing`, so the sort pictures and threat model 16a are unchanged. Photos on teaching screens get their own row, 16b.
- **The picture matches the words.** The `calm` photo is a parent soothing a crying baby, which fits the crying lessons and coach. "Ready to play" (2d) used `calm` as its thumbnail and now uses `mat`.
- **Not cached for offline use.** The service worker's list stays as it is (no WebP), so the app's first download does not grow by about half a megabyte. Offline, the drawings show instead.
- **Safety check before any photo goes in.** Every baby in these photos is awake and watched during tummy time, face and nose clear, arms forward, nothing loose near the face, on a firm flat surface; the only sleeping baby is on its back in an empty crib. Pictures that failed this check, or had warped hands or faces, were thrown out.

## Options not taken
- **Use ADR 0017's `photo` field in the lesson files.** That changes lesson files (and their versions) for pictures that may be gone after one call, and each would need a caption and a catalog string.
- **Replace the drawings outright.** Then there is no fallback offline, and no way back if the client says no.
- **Stock photos.** The build environment cannot reach the stock sites, and generated photos let us match the app's sage and oat look and show the exact positions the lessons teach.

## Consequences
- To go back to drawings everywhere: empty `scenePhotos` and delete the files. Nothing else changes.
- The photos are AI-generated (Figma's image tool, in the project's Figma file). Figma's AI terms give the customer the rights to the output; generated images may have no copyright protection of their own. `CREDITS.md` and the design asset manifest record the tool, models and prompts.
- A picture of a position is not a clinical check. The review pack (`content:review-pack`) lists alt text, not images, so the nine photos go to the clinician as their own list (the files in `apps/web/public/media/scenes/`) before a real release.

## Reopen if
- The client prefers real photos, or wants changes to who is shown.
- A photo is wanted offline (then add WebP to the precache list and to `scripts/check-precache.mjs` on purpose).

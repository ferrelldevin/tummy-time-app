# 68. The turtle drawing comes out of the lessons

## What was built?

Fifteen places in seven lessons showed the turtle "guide" drawing: a lesson's card picture, its first screen, its last screen and one Remember panel. They now show the app's sample photos instead, picked to fit each screen. A screen with no picture of its own now falls back to the "welcome" photo, not the turtle.

The same change swaps one sample photo. The "chest" photo (tummy to tummy on a grown-up's chest) showed the adult reclined on a bed with loose bedding. An independent review flagged that against the lesson's own safe-setup rule. It is now a grandmother reclined in an armchair, with her hands on the awake baby and no bedding.

## Why this way?

- Devin chose photos for the lessons on the Dec 30 call. The turtle was a stand-in, not the client's character (CREDITS.md).
- The turtle drawing stays in the code, because the style guide and its tests still draw it and another open PR touches its colors. It just isn't used by any lesson.
- A different photo per screen, not one photo everywhere, so a lesson doesn't show the same picture at its start and end.
- Each lesson's words did not change, but the lesson files did, so each lesson's `version:` went up by one and `content/lesson-versions.json` was updated (`pnpm content:versions`), as the content test asks.

## What were the steps, in order?

1. Found every use: `grep -rn "guide" content/lessons apps/web/src`.
2. In each lesson file, replaced `picture: guide` and `illustration: guide` with a fitting scene. For example, in `what-counts-as-tummy-time.md`:

   old:
   ```yaml
   illustration: guide
   ...
     - type: intro
       picture: guide
   ...
     - type: finish
       picture: guide
   ```
   new:
   ```yaml
   illustration: mat
   ...
     - type: intro
       picture: welcome
   ...
     - type: finish
       picture: mat
   ```
3. In `apps/web/src/pages/GuidedLesson.tsx`, the fallback for a screen with no picture, in four places:

   old:
   ```tsx
   scene={screen.picture ?? "guide"}
   ```
   new:
   ```tsx
   scene={screen.picture ?? "welcome"}
   ```
4. Replaced `apps/web/public/media/scenes/chest-480.webp` and `chest-960.webp` with the armchair photo, cropped to the same 960 by 644 shape. CREDITS.md says why and where it came from.
5. Raised `version:` by one in the seven changed lessons and ran `pnpm content:versions`.
6. Ran all web tests (1359 pass), types and lint.

## How would I build it myself?

```bash
pnpm install
pnpm build:shared
pnpm content:versions
cd apps/web && pnpm vitest run
```

## How do I open it and follow along?

Run `pnpm --filter @tummy/web dev`, open Lessons, and start "What Is Tummy Time?". The first and last screens show photos, and step 5 shows the armchair photo.

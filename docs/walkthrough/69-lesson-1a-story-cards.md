# 69. Lesson 1a as photo story cards

## What was built?

Lesson 1a, "What Is Tummy Time?", now has four story-card photos made for it, one per part of the story:

| Screen | Photo |
|---|---|
| First screen | A father beside his baby on a floor mat |
| Remember: Back to sleep | A baby asleep on their back in a bare crib |
| Your turn: Tummy to tummy | A grandmother reclined in an armchair, the baby on her chest |
| Last screen | A mother face to face with her baby on a mat |

The two long paragraphs are now short lines. Step 2 keeps the safety line, then three lines. Step 5 is four lines. The words are the client's own, only split where each sentence ends, so nothing new needs a clinician's sign-off that the old words did not (the whole lesson is still a marked Draft). Step 2's video frame shows the "welcome" photo, so it no longer repeats the Remember screen's photo.

## Why this way?

- Devin picked photos for Lesson 1a on the Dec 30 call, and asked for the picture set to be easy to swap for the soft painted one. All four photos live in one folder, `apps/web/public/media/lessons/what-counts-as-tummy-time/`, under plain names. Swapping is four files with the same names plus four descriptions in `en.ts`.
- They go in through the lesson file's `photo:` field (ADR 0017), the path built for the client's own photos. If a photo fails to load, the drawing shows with the photo's description, so nothing breaks.
- Short lines came from Devin's note on the learn card, "there's sentences, but it's a paragraph". A paragraph whose every line starts with "- " now shows as a list. That is a general content rule, so any lesson can use it.
- The lines keep the client's exact sentences. The content test allows at most four sentences in a block; splitting a sentence into two would have added sentences and changed the client's words.
- The lesson style (story card, photo story or calm reading) is not decided yet. This change is only content and photos, so it holds whichever style Devin picks.

## What were the steps, in order?

1. Made the four photos 960 by 720 WebP files from the Dec 30 story-card set.
2. In `content/lessons/what-counts-as-tummy-time.md`, added a `photo:` to the intro, the "Back to sleep" panel, the try screen and the finish, for example:

   old:
   ```yaml
     - type: intro
       picture: welcome
   ```
   new:
   ```yaml
     - type: intro
       picture: welcome
       photo:
         src: /media/lessons/what-counts-as-tummy-time/1-learn.webp
         alt: story-1a-floor
         credit: Sample photo made with AI for TeleTummy
   ```
3. Cut the learn paragraph into lines:

   old:
   ```yaml
         Tummy time is play on your baby's tummy while your baby is awake and you are watching. It can be on a firm, flat surface like a mat on the floor, or with your baby on your chest. When your baby gets sleepy, lay your baby on their back in their own safe sleep space.
   ```
   new:
   ```yaml
         - Tummy time is play on your baby's tummy while your baby is awake and you are watching.
         - It can be on a firm, flat surface like a mat on the floor, or with your baby on your chest.
         - When your baby gets sleepy, lay your baby on their back in their own safe sleep space.
   ```
   and the try text the same way, one line per sentence.
4. In `packages/shared/src/content.ts`, the learn screen takes an optional `picture` for the video frame:

   old:
   ```ts
       heading: text.optional(),
       text,
   ```
   new:
   ```ts
       heading: text.optional(),
       text,
       picture: picture.optional(),
   ```
5. In `apps/web/src/pages/GuidedLesson.tsx`, a new `LessonText` component shows a screen's text: paragraphs, the checked safety line, and a `<ul class="lesson-lines" role="list">` for dashed lines. The learn and try screens use it, and the video frame uses `screen.picture ?? "mat"`. `role="list"` keeps it a list for VoiceOver in Safari, which drops list meaning when the bullets are hidden (a test checks this).
6. Added `.lesson-lines` to `styles.css`: a small dot in the primary color, the lead text size, even gaps.
7. Added the four descriptions to `photoAlt` in `apps/web/src/strings/en.ts`.
8. Raised the lesson's version and ran `pnpm content:versions`.
9. Tests: a dashed paragraph shows as a list with no dashes, on learn and try screens, with axe clean; the video frame uses the screen's picture or the mat; every photo a lesson names exists as a file. The new player tests fail without the change.

## How would I build it myself?

```bash
pnpm install
pnpm build:shared
pnpm content:versions
cd apps/web && pnpm vitest run src/pages/GuidedLesson.test.tsx src/content/content.test.ts
```

## How do I open it and follow along?

Run `pnpm --filter @tummy/web dev`, open Lessons, and start "What Is Tummy Time?". Step 1 shows the father on the mat, step 2 shows three short lines under the safety line, step 4's "Back to sleep" shows the crib photo, step 5 shows four lines and the armchair photo, and the last screen shows the mother and baby.

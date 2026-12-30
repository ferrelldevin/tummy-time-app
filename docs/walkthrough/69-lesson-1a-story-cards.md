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

- Devin picked photos for Lesson 1a on the Dec 30 call, and asked for the picture set to be easy to swap for the soft painted one. All four photos live in one folder, `apps/web/public/media/lessons/what-counts-as-tummy-time/`, named for the screen each is on (`intro-floor`, `remember-crib`, `try-chest`, `finish-close`). Swapping is four files with the same names plus four descriptions in `en.ts`.
- They go in through the lesson file's `photo:` field (ADR 0017), the path built for the client's own photos. If a photo fails to load, the drawing shows with the photo's description, so nothing breaks.
- Short lines came from Devin's note on the learn card, "there's sentences, but it's a paragraph". A paragraph whose every line starts with "- " now shows as a list. That is a general content rule, so any lesson can use it.
- The lines keep the client's exact sentences. Splitting a sentence in two would change the client's words and add sentences, and the short-screen tests cap how many sentences a screen may hold.
- One rule, in one place: `packages/shared/src/short-lines.ts` says what a list paragraph is. The app uses it to draw the list, the word check (`lesson-words.test.ts`) uses it to read the lines as the same sentences joined, and the content schema uses it to refuse a paragraph that mixes plain and dashed lines.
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
         src: /media/lessons/what-counts-as-tummy-time/intro-floor.webp
         alt: story-1a-floor
         credit: Sample made with AI for TeleTummy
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
5. Added `packages/shared/src/short-lines.ts` with `paragraphsOf`, `shortLines`, `mixesShortLines` and `asProse`. In `content.ts`, learn and try text use a refined `linesText`:

   old:
   ```ts
       heading: text.optional(),
       text,
   ```
   new:
   ```ts
       heading: text.optional(),
       text: linesText,
   ```
   and in `packages/shared/test/lesson-words.test.ts` the word check reads list paragraphs as prose:

   old:
   ```ts
         out.push(
           ...value
             .split(/\n\s*\n/)
             .map((s) => s.trim())
             .filter(Boolean),
         );
   ```
   new:
   ```ts
         out.push(...paragraphsOf(value).map(asProse));
   ```
   so the lesson's recorded word fingerprint is unchanged.
6. In `apps/web/src/pages/GuidedLesson.tsx`, the learn and try screens draw their text with a new `LessonText`, and the video frame takes the screen's picture:

   old:
   ```tsx
         {screen.text.split(/\n\s*\n/).map((paragraph, i) =>
           isSafetyBasics(paragraph) ? (
             <p key={i} className="safety-line">...</p>
           ) : (
             <p key={i} className="lead">{paragraph.trim()}</p>
           ),
         )}
         <LessonVideo ... scene="mat" />
   ```
   new:
   ```tsx
         <LessonText text={screen.text} />
         <LessonVideo ... scene={screen.picture ?? "mat"} />
   ```
   and on the try screen:

   old:
   ```tsx
         <p className="lead">{screen.text}</p>
   ```
   new:
   ```tsx
         <LessonText text={screen.text} />
   ```
   `LessonText` draws a list paragraph as `<ul className="lesson-lines" role="list">`. `role="list"` keeps it a list for VoiceOver in Safari, which drops list meaning when the bullets are hidden; `list-semantics.test.ts` and the new player test both check it.
7. Added `.lesson-lines` to `apps/web/src/styles.css`:

   old:
   ```css
   /* The safety basics on a learn screen: ... */
   ```
   new:
   ```css
   .lesson-lines { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: var(--space-3); font-size: var(--font-size-lead); line-height: 1.45; }
   .lesson-lines li { position: relative; padding-left: 1.25rem; }
   .lesson-lines li::before { /* a small dot in the primary color */ }
   /* The safety basics on a learn screen: ... */
   ```
   and the four photo descriptions to `photoAlt` in `apps/web/src/strings/en.ts`:

   old:
   ```ts
   photoAlt: {} as Readonly<Record<string, string>>,
   ```
   new:
   ```ts
   photoAlt: {
     "story-1a-floor": "A father lies on the floor beside his baby. ...",
     "story-1a-crib": "A baby sleeps on their back in a sleep sack, ...",
     "story-1a-chest": "A grandmother leans back in an armchair. ...",
     "story-1a-close": "A mother lies on the floor face to face with her baby. ...",
   } as Readonly<Record<string, string>>,
   ```
   The clinician's review pack now keeps line breaks (`.text{white-space:pre-line}` in `review-pack.ts`), so the lines read as lines there too.
8. Raised the lesson's version and ran `pnpm content:versions`.
9. Tests: the shared rule and the schema's refusal of mixed paragraphs (`short-lines.test.ts`); a dashed paragraph shows as a list with no dashes, on learn and try screens, with axe clean; the video frame uses the screen's picture or the mat; every photo a lesson names exists as a file. The new player tests fail without the change.

## How would I build it myself?

```bash
pnpm install
pnpm build:shared
pnpm content:versions
cd apps/web && pnpm vitest run src/pages/GuidedLesson.test.tsx src/content/content.test.ts
```

## How do I open it and follow along?

Run `pnpm --filter @tummy/web dev`, open Lessons, and start "What Is Tummy Time?". Step 1 shows the father on the mat, step 2 shows three short lines under the safety line, step 4's "Back to sleep" shows the crib photo, step 5 shows four lines and the armchair photo, and the last screen shows the mother and baby.

## After the real-browser check

Walking the lesson on the preview build showed two small things.

1. The "How did it go?" answers mixed full stops: one had none, three did. They are buttons, so none get one. In `apps/web/src/strings/en.ts`:

   old:
   ```ts
   okay: "It went okay.",
   "a-little-hard": "It was a little hard.",
   "had-to-stop": "We had to stop.",
   ```
   new:
   ```ts
   okay: "It went okay",
   "a-little-hard": "It was a little hard",
   "had-to-stop": "We had to stop",
   ```
   The end-to-end test that taps "It went okay" changed with it.
2. Under each photo the app writes "Photo: " before the credit, so the credit read "Photo: Sample photo made with AI for TeleTummy". In the lesson file:

   old:
   ```yaml
   credit: Sample photo made with AI for TeleTummy
   ```
   new:
   ```yaml
   credit: Sample made with AI for TeleTummy
   ```
   The lesson's version went up, as for any change to its words.
3. The step heading had a thick blue box in the check's pictures. The app moves focus to each new step's heading so a screen reader reads it. The check pressed buttons from a script, which Chrome counts as a keyboard, so it drew the focus ring. A test with real finger taps on the live demo showed no ring, and a test with Tab and Enter showed it. A heading cannot be pressed, so it now draws no ring at all; buttons, links, fields and answers keep theirs. In `apps/web/src/styles.css`, one rule right after `:focus-visible` replaces four per-screen rules (page headings, question legends, the coach heading, and Home's hidden heading, which used to appear when it had keyboard focus):

   old (four rules, now gone):
   ```css
   .page-heading:focus-visible {
     outline: var(--focus-width) solid var(--color-focus);
     outline-offset: 0.125rem;
   }
   .question__title:focus-visible {
     outline: var(--focus-width) solid var(--color-focus);
   }
   .coach h2:focus-visible {
     outline: var(--focus-width) solid var(--color-focus);
   }
   .page-heading.visually-hidden:focus-visible {
     position: static;
     width: auto;
     height: auto;
     margin: 0;
     overflow: visible;
     clip-path: none;
     white-space: normal;
   }
   ```
   and the Home gap rule no longer needs its exception:

   old:
   ```css
   .page > .page-heading.visually-hidden:not(:focus-visible) + * {
   ```
   new:
   ```css
   .page > .page-heading.visually-hidden + * {
   ```
   The `:focus { outline: none }` lines for `.page-heading`, `.question__title` and `.coach h2` went too: the one new rule covers them.

   new:
   ```css
   :where(h1, h2, h3, p, legend)[tabindex="-1"]:focus {
     outline: none;
   }
   ```
   `:where()` adds nothing to the selector's weight, so the rule beats the general `:focus-visible` ring only by its `[tabindex="-1"]` part, and never a button's own ring. The Home end-to-end test now checks that the hidden heading takes focus and stays hidden with no ring.
4. The first short line sat close to the box or photo credit above it, because the stack's gap is smaller than the gap between lines plus their leading. In `styles.css`:

   old:
   ```css
   /* (no rule: the stack's 0.75rem gap) */
   ```
   new:
   ```css
   .safety-line + .lesson-lines,
   .screen-photo + .lesson-lines {
     margin-top: var(--space-5);
   }
   ```
   After a heading or a drawing the usual stack gap stays, as for any paragraph.
   Two checks in `styles.test.ts` hold both rules in place.
5. On the learn screen the round play mark sat in the middle of the video poster, right on the baby in the photo. It now sits in the poster's lower left corner, so it covers no face in any lesson's poster. In `styles.css`:

   old:
   ```css
   .video-slot__play {
     position: absolute;
     inset: 0;
     margin: auto;
   ```
   new:
   ```css
   .video-slot__play {
     position: absolute;
     left: var(--space-3);
     bottom: var(--space-3);
   ```

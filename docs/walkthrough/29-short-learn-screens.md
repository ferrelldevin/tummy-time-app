# Short learn screens and plain care-team gaps

The client asked on a review call for about three sentences and one question on a screen. Every learn screen led with the safety basics ("Baby awake, always watched, on a firm, flat surface.") and then three sentences of teaching, so it read as four or five sentences of prose. Lessons 1c and 2a also showed "(Placeholder: the care team fills this in.)" inside their care-team gaps, which said the same thing as the gap box and the draft banner around it.

**Where this stands.** Words are unchanged except that one repeated note. The clinical wording for 1c and 2a is still a marked gap for the client's care team: the style guide has no wording for when to start tummy time at home, for devices, or for how being born early changes the start, so we do not write it.

## 1. What was built

| Change | Where |
|---|---|
| `isSafetyBasics()` finds the basics paragraph; a learn screen shows it as one checked line (`.safety-line`), not as a paragraph | `packages/shared/src/safety-basics.ts`, `apps/web/src/pages/GuidedLesson.tsx`, `apps/web/src/styles.css` |
| The "(Placeholder: ...)" note left the three care-team gaps in lessons 1c and 2a only | `content/lessons/when-to-begin.md`, `content/lessons/different-starting-points.md` |
| Both lessons go from version 2 to 3, with the version record regenerated | the two lessons, `content/lesson-versions.json`, `packages/shared/src/content-index.generated.ts` |
| New word fingerprints for the two lessons, with the reason beside each | `packages/shared/test/lesson-words.test.ts` |
| A content test: every learn screen keeps to three sentences, the basics aside | `packages/shared/test/short-learn-screens.test.ts` |
| Render tests: the basics show as the checked line, word for word, and axe finds nothing | `apps/web/src/pages/GuidedLesson.test.tsx` |

## 2. Why this way

**Change the look, not the words.** The basics are required on every tummy time lesson (content style guide), and the words wait for a clinician. Cutting or rewording them would break both rules. Showing them as a short checked line keeps every word and makes the screen read as a reminder plus three sentences.

**Match the whole paragraph.** `isSafetyBasics` matches only a paragraph that is exactly the basics, in their long or short form. A paragraph that starts with the basics and goes on to teach stays ordinary prose and still counts toward the three sentences. The app and the content test share the one check from `@tummy/shared`, so they cannot drift apart. A test covers both cases.

**Count sentences honestly.** A sentence can end inside quotes ("Back to sleep, tummy to play.") or brackets. The count allows closing quotes and brackets after the full stop, and a test checks it.

**The gap already says it.** A step that starts with `CARE TEAM:` renders in a dashed box labelled "Ask your baby's care team", and a placeholder lesson shows the draft banner on every screen. The extra note in brackets was a third label for the same thing, so it went. The gap and the banner stay.

**A word change raises the version.** `content/README.md` says to raise `version:` after any change to a lesson's words, because research events record which version a family saw.

## 3. Old -> new

`content/lessons/when-to-begin.md`, both care-team steps:

```
- text: "CARE TEAM: when to start tummy time after your baby comes home. (Placeholder: the care team fills this in.)"
->
- text: "CARE TEAM: when to start tummy time after your baby comes home."
```

`apps/web/src/pages/GuidedLesson.tsx`, the learn screen's paragraphs:

```
<p key={i} className="lead">{paragraph.trim()}</p>
->
isSafetyBasics(paragraph)
  ? <p className="safety-line"><Icon name="check" /><span>{paragraph.trim()}</span></p>
  : <p className="lead">{paragraph.trim()}</p>
```

## 4. Build it yourself

1. Add `isSafetyBasics(paragraph)` to `packages/shared/src/safety-basics.ts` and export it from the package, so the app and the content test use the same check.
2. In `LearnScreen`, split the text on blank lines as before and pick the checked line or a `lead` paragraph for each part.
3. Add `.safety-line` with tokens only: `--color-teal-soft` behind, `--color-text` for the words, `--radius-1` so it still looks right if it wraps on a small phone.
4. Edit the lesson files, raise `version:`, then run `pnpm content:versions`.
5. Run the lesson-words test, read the two new fingerprints it prints, and update them with a comment saying why.

## 5. Run it

```
pnpm lint
pnpm typecheck
pnpm --filter @tummy/shared test
pnpm --filter @tummy/web test
pnpm build:demo
```

Open "Why Tummy Time Matters" (1b), tap Start, and the next screen shows the checked line above the teaching. Lessons 1c and 2a show the care-team gaps without the bracketed note.

## 6. Left open

- The 1a "Try it" screen keeps four sentences. The fourth tells you to move a sleepy baby to their back in their sleep space, which is a safe-sleep line we do not cut.
- The care-team wording in 1c and 2a waits on the client's clinicians.
- Other lessons (4e and the scrolling lessons) still carry the bracketed note in their gaps. Taking it out there is the same change, kept for its own pull request so this one stays to the two lessons asked for.

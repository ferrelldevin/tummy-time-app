# 0019: Sign-offs for words that live in the word list

Status: Accepted (Dec 14, 2026). The pull request that adds this record merged into `main`, which was the condition this record set. Builds on the Block 14 sign-off record (`content/approvals.json`, walkthrough chapter 23). Nothing new is stored on the server.

## Context
- A clinician signs off lessons and the "When to call" card in their content files: `status`, `approvedBy`, `approvedOn`, and a fingerprint of the words in `content/approvals.json`. Approved words that change afterwards fail the build.
- Two groups of words caregivers read live in the app's word list (`apps/web/src/strings/en.ts`), not in a content file: the "Baby crying?" coach (`babyCrying`) and the lines shown on every lesson ("get help", the care-team note, the video note, "how did it go"; until 15 Dec 2026 this list also named the draft label, see the note under Decision). They had no way to record a sign-off, so the release check always listed them and a final release could never pass.
- Photo descriptions are also in the word list (`photoAlt`), named from a lesson's `photo.alt`. A lesson's fingerprint covered the name, not the description, so a description could change after the lesson was approved without anyone noticing.

## Decision
- **The words stay in the word list.** Moving them into content files would split the screen's text between two places and lose translation and type checks.
- **Their sign-off lives in `content/word-list-signoffs.json`**, one entry per group (`baby-crying`, `every-lesson`) with the same `status`, `approvedBy` and `approvedOn` rules as a lesson. The shared schema (`wordListSignOffsSchema`) refuses a missing group, an unknown key, or `approved` without a name and date.
- **What a group's sign-off covers is one function**, `wordListWords` in `apps/web/src/content/word-list-items.ts`. The fingerprint hashes what it returns. The review pack shows one row per string of the group, and a test checks that those rows are exactly the strings `wordListWords` returns, in both directions: no covered word is left out, and no row shows a word the sign-off does not cover.
- **"Every lesson" is the sentences and choices the lesson frame shows around a lesson's own content**: the help and care-team lines (and, until 15 Dec 2026, the draft label), the video and photo notes, the line before the quiz, the try-it buttons, the "how did it go" question with its answers and replies, and the later check-in about a saved activity. Screen headings, navigation, progress and status marks and quiz right/wrong feedback are left out on purpose: they say nothing about care, and covering them would undo a sign-off for a button rename. The coach is its whole `babyCrying` group.
  > Changed 15 Dec 2026, with Devin's one-notice change: `every-lesson` no longer covers the draft label, and does not cover the small "Draft" tag that lesson screens now show instead. Both are status marks, like the progress marks above: they say that the words are not signed off yet and disappear once they are, so a sign-off that covered them would approve a mark that is about to go, and changing the mark would undo a sign-off of care wording. They are left out on purpose, and a test (`review-pack.test.ts`) checks that neither is in the group. The draft label now shows only on When to call, the coach and other safety screens; lessons show the tag; the header's Draft badge says it for the whole app. No group had been signed off, so no recorded sign-off changes. See `docs/walkthrough/33-one-test-notice.md`.
- **The groups join the sign-off record as `word-list/<group>`**, after the lessons and the card, under the same rules: changed words under a recorded date are refused, and a new sign-off is recorded only when `SIGN_OFF=word-list/<group>` names it.
- **A lesson that shows a photo is fingerprinted with that photo's description.** Changing a description in the word list counts as changing every approved lesson that shows it. A lesson with no photo keeps the fingerprint it had.
- **The coach's draft notice and its "Draft ideas" label go away once the coach is signed off**, as a lesson's draft notice does once the lesson is.
- **The release check lists a group until it is approved**, naming the sign-off file and group.

## Considered
- **A status field inside `en.ts`.** Simpler, but the word list would then carry sign-off names, and the scripts would have to trust TypeScript for the approval rule that CI enforces on JSON.
- **Fingerprinting the whole word list.** Any button label change anywhere would undo every sign-off, so sign-offs would stop meaning anything.

## Consequences
- The scripts now read the word list. Node 22 runs the TypeScript file directly (type stripping), so `pnpm build:shared` must run first, as it already does in CI and the release workflow.
- An approved lesson hides its draft label even while the every-lesson lines are unsigned. The release check still lists those lines, so a final release cannot pass in that state.
- Photo, video and caption files themselves are still outside the fingerprint. None exist yet.
- Which lesson-frame lines belong in `every-lesson` is a judgment, written in `word-list-items.ts`. A test checks the pack against that list, but no test can see what the screens show, so a new frame sentence must be added by hand.

## As built
- Schema and parser: `wordListSignOffsSchema`, `parseWordListSignOffsFile` in `packages/shared/src/content.ts`.
- Words covered: `apps/web/src/content/word-list-items.ts`. App read: `apps/web/src/content/word-list-signoffs.ts` (used by `BabyCrying.tsx`).
- Rules: `approvalItems` and `releaseBlockers` in `scripts/content-approvals.mjs`; the word list is loaded by `scripts/word-list-input.mjs` for `content-versions.mjs` and `check-release.mjs`.
- Review pack: `apps/web/src/content/review-pack.ts`.
- Tests: `apps/web/tooling/content-approvals.test.ts` ("words in the word list"), `apps/web/src/content/review-pack.test.ts`, `apps/web/src/content/content.test.ts`, `apps/web/src/pages/BabyCrying.signoff.test.tsx`, `packages/shared/test/content-schema.test.ts`.

Lessons and the safety card live here as files. See docs/adding-a-lesson.md.

- `lessons/` has one Markdown file per lesson. Add a file and the lesson appears in the app.
- `lesson-versions.json` records each lesson's content version and a fingerprint of its words. After you change a lesson, raise its `version:` by one and run `pnpm content:versions`; a test fails until you do.
- `word-list-signoffs.json` holds the sign-off status of the words that live in the app's word list: the "Baby crying?" coach and the lines on every lesson (ADR 0019).
- `approvals.json` records every clinician sign-off: its date and a fingerprint of what it covered, never a name. It only grows. `pnpm content:versions` writes it; a test fails if approved words change without a new, later sign-off.
- `safety-card.json` is the "When to call" card.

The test in `packages/shared/test/content-schema.test.ts` checks every file here.

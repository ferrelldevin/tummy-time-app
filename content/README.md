Lessons and the safety card live here as files. See docs/adding-a-lesson.md.

- `lessons/` has one Markdown file per lesson. Add a file and the lesson appears in the app.
- `lesson-versions.json` records each lesson's content version and a fingerprint of its words. After you change a lesson, raise its `version:` by one and run `pnpm content:versions`; a test fails until you do.
- `safety-card.json` is the "When to call" card.

The test in `packages/shared/test/content-schema.test.ts` checks every file here.

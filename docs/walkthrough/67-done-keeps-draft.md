# 67. A finished lesson keeps its Draft tag

## What was built?

On the lesson list, a lesson that is marked done showed "Done" in place of "Draft". But "Draft" means a clinician has not signed off the lesson's words yet, and finishing the lesson does not change that. Now a done draft lesson shows both tags: **Done**, then **Draft**. A signed-off lesson shows only Done, as before.

## Why this way?

- The project rule (CLAUDE.md): medical wording is shown with the placeholder label or a recorded sign-off. The Draft tag is that label on the list. Hiding it once a family finished the lesson would show the same unchecked words without the label.
- Both tags fit on the card's small line, which already wraps (`flex-wrap`), so nothing new was needed in the styles.
- Found by an independent review of the redrawn Lessons screens.

## What were the steps, in order?

1. In `apps/web/src/components/LessonRow.tsx`, the two tags stop being either-or:

   old:
   ```tsx
   {done ? (
     <span className="tag tag--done">{en.lessons.doneTag}</span>
   ) : lesson.status === "placeholder" ? (
     <DraftTag />
   ) : null}
   ```
   new:
   ```tsx
   {done ? <span className="tag tag--done">{en.lessons.doneTag}</span> : null}
   {/* A done lesson is still a draft until a clinician signs it off, so both tags show. */}
   {lesson.status === "placeholder" ? <DraftTag /> : null}
   ```
2. Added a test in `apps/web/src/pages/Lessons.test.tsx`: a done draft lesson has Done then Draft (with the full screen-reader label), a done signed-off lesson has Done only, and axe finds nothing.
3. Checked the test fails without the change (it did), then ran all web tests, types and lint.

## How would I build it myself?

```bash
pnpm install
pnpm build:shared
cd apps/web
pnpm vitest run src/pages/Lessons.test.tsx
```

## How do I open it and follow along?

1. Run `pnpm --filter @tummy/web dev` and open Lessons.
2. Finish "What Is Tummy Time?" and go back to Lessons. Its card shows **Done** and **Draft** side by side.

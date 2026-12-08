import type { Lesson } from "@tummy/shared";

/**
 * Lesson order (ADR 0013): which lessons are open, which are a choice, and what comes next.
 * Worked out from the lesson files' `opensAfter` and `branch` and the IDs of lessons marked done,
 * which the phone already keeps. Nothing new is stored.
 *
 * - A lesson with `opensAfter` is locked until ANY ONE of those lessons is done.
 * - Lessons with the same `branch` are a choice. Finishing one counts the step as done; the
 *   others stay open as extras.
 */

export type LessonState =
  | { kind: "done" }
  | { kind: "open"; pickOne: boolean }
  | { kind: "extra" }
  | { kind: "locked"; after: Lesson[] };

export function isOpen(lesson: Lesson, done: readonly string[]): boolean {
  return lesson.opensAfter.length === 0 || lesson.opensAfter.some((id) => done.includes(id));
}

/** The other lessons in the same branch. */
function siblings(lesson: Lesson, lessons: readonly Lesson[]): Lesson[] {
  if (lesson.branch === undefined) return [];
  return lessons.filter((l) => l.branch === lesson.branch && l.id !== lesson.id);
}

/** A branch step is done when any lesson in it is done. */
function stepDone(lesson: Lesson, lessons: readonly Lesson[], done: readonly string[]): boolean {
  return done.includes(lesson.id) || siblings(lesson, lessons).some((l) => done.includes(l.id));
}

export function lessonState(
  lesson: Lesson,
  lessons: readonly Lesson[],
  done: readonly string[],
): LessonState {
  if (done.includes(lesson.id)) return { kind: "done" };
  if (!isOpen(lesson, done)) {
    return {
      kind: "locked",
      after: lesson.opensAfter
        .map((id) => lessons.find((l) => l.id === id))
        .filter((l): l is Lesson => l !== undefined),
    };
  }
  if (stepDone(lesson, lessons, done)) return { kind: "extra" };
  return { kind: "open", pickOne: siblings(lesson, lessons).length > 0 };
}

/** Progress through a list, counting each branch once: "3 of 5 lessons done". */
export function progress(
  list: readonly Lesson[],
  done: readonly string[],
  /** Where to look for the other side of a choice: every lesson, so the lists agree. */
  pool: readonly Lesson[] = list,
): { done: number; total: number } {
  const seen = new Set<string>();
  let total = 0;
  let finished = 0;
  for (const lesson of list) {
    const step = lesson.branch ?? lesson.id;
    if (seen.has(step)) continue;
    seen.add(step);
    total += 1;
    if (stepDone(lesson, pool, done)) finished += 1;
  }
  return { done: finished, total };
}

/**
 * The next lesson to suggest: the first open lesson in the list whose step is not done yet. At a
 * branch, the lesson that matches more of the caregiver's pathway tags wins (for example, the
 * crying lesson for a family who said their baby cries), then the one listed first.
 */
export function nextLesson(
  list: readonly Lesson[],
  done: readonly string[],
  tags: ReadonlySet<string> = new Set(),
  /**
   * Where to look for the other side of a choice. Pass every lesson when `list` is only part of
   * them, so a step whose other side is done (or outside `list`) is still seen as done.
   */
  pool: readonly Lesson[] = list,
): Lesson | undefined {
  const score = (l: Lesson) => l.pathways.filter((p) => p !== "core" && tags.has(p)).length;
  for (const lesson of list) {
    if (stepDone(lesson, pool, done) || !isOpen(lesson, done)) continue;
    const choices = [lesson, ...siblings(lesson, list)].filter((l) => isOpen(l, done));
    return choices.reduce((best, l) => (score(l) > score(best) ? l : best));
  }
  return undefined;
}

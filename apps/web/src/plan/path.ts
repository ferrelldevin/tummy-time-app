import type { Lesson } from "@tummy/shared";

/**
 * Lesson order (ADR 0013): which lessons are open, and what comes next. Worked out from the lesson
 * files' `opensAfter` and `planned` and the IDs of lessons marked done, which the phone already
 * keeps. Nothing new is stored.
 *
 * - A lesson with `opensAfter` is locked until ALL of those lessons are done, as in the client's
 *   lesson map.
 * - A planned lesson is in the map but not written yet. It never opens.
 */

export type LessonState =
  { kind: "done" } | { kind: "open" } | { kind: "planned" } | { kind: "locked"; after: Lesson[] };

export function isOpen(lesson: Lesson, done: readonly string[]): boolean {
  return !lesson.planned && lesson.opensAfter.every((id) => done.includes(id));
}

export function lessonState(
  lesson: Lesson,
  lessons: readonly Lesson[],
  done: readonly string[],
): LessonState {
  if (done.includes(lesson.id)) return { kind: "done" };
  if (lesson.planned) return { kind: "planned" };
  if (!isOpen(lesson, done)) {
    // Only the lessons still to finish, so the list gets shorter as the caregiver goes.
    return {
      kind: "locked",
      after: lesson.opensAfter
        .filter((id) => !done.includes(id))
        .map((id) => lessons.find((l) => l.id === id))
        .filter((l): l is Lesson => l !== undefined),
    };
  }
  return { kind: "open" };
}

/** Progress through a list: "3 of 5 lessons done". Planned lessons are not counted yet. */
export function progress(
  list: readonly Lesson[],
  done: readonly string[],
): { done: number; total: number } {
  const written = list.filter((l) => !l.planned);
  return { done: written.filter((l) => done.includes(l.id)).length, total: written.length };
}

/** The next lesson to suggest: the first lesson in the list that is open and not done yet. */
export function nextLesson(list: readonly Lesson[], done: readonly string[]): Lesson | undefined {
  return list.find((l) => !done.includes(l.id) && isOpen(l, done));
}

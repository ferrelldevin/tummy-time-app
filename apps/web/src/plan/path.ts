import type { Lesson } from "@tummy/shared";

/**
 * Lesson order (ADR 0013, ADR 0017): which lessons are open, and what comes next. Worked out from
 * the lesson files' `opensAfter` and `planned` and the IDs of lessons marked done, which the phone
 * already keeps. Nothing new is stored.
 *
 * - A lesson with `opensAfter` is locked until ALL of those lessons are done, as in the client's
 *   lesson map.
 * - A planned lesson is in the map but not written yet. It never opens.
 * - A planned lesson never blocks a written one (ADR 0017, inferred). Nobody can finish a lesson
 *   that is not written, so in its place the lesson waits for what the planned lesson waits for,
 *   and so on down the map. The client's map is unchanged; only how it is read changed.
 */

export type LessonState =
  { kind: "done" } | { kind: "open" } | { kind: "planned" } | { kind: "locked"; after: Lesson[] };

/**
 * The IDs of the lessons still standing between `lesson` and being open. A planned lesson in
 * `opensAfter` is replaced by what it waits for, so only written lessons (or an ID that names no
 * lesson, which stays locked, as before) are left. `seen` stops a loop in a broken map.
 */
function waitingFor(
  lesson: Lesson,
  all: readonly Lesson[],
  done: readonly string[],
  seen = new Set<string>([lesson.id]),
): string[] {
  const out: string[] = [];
  for (const id of lesson.opensAfter) {
    if (done.includes(id) || seen.has(id)) continue;
    seen.add(id);
    const before = all.find((l) => l.id === id);
    // A planned lesson that waits for nothing adds nothing here, so the lesson behind it can
    // open as if it were done. That is the ADR 0017 rule, on purpose: no written lesson stands
    // in the way, and nobody can finish a lesson that is not written. (A planned lesson still
    // never opens itself, and is never counted as done.)
    if (before?.planned) out.push(...waitingFor(before, all, done, seen));
    else out.push(id);
  }
  return out;
}

/**
 * Open: written, and every lesson it waits for is done. `all` is every lesson, not just a plan,
 * so a planned lesson outside the plan is still seen as planned.
 */
export function isOpen(lesson: Lesson, done: readonly string[], all: readonly Lesson[]): boolean {
  return !lesson.planned && waitingFor(lesson, all, done).length === 0;
}

export function lessonState(
  lesson: Lesson,
  lessons: readonly Lesson[],
  done: readonly string[],
): LessonState {
  if (done.includes(lesson.id)) return { kind: "done" };
  if (lesson.planned) return { kind: "planned" };
  if (!isOpen(lesson, done, lessons)) {
    // Only written lessons still to finish, in list order, so the list gets shorter as the
    // caregiver goes and never names a lesson nobody can finish yet.
    const ids = waitingFor(lesson, lessons, done);
    return { kind: "locked", after: lessons.filter((l) => ids.includes(l.id)) };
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

/**
 * The next lesson to suggest: the first lesson in `list` that is open and not done yet. `all` is
 * every lesson, for what the lessons in `list` wait for.
 */
export function nextLesson(
  list: readonly Lesson[],
  done: readonly string[],
  all: readonly Lesson[],
): Lesson | undefined {
  return list.find((l) => !done.includes(l.id) && isOpen(l, done, all));
}

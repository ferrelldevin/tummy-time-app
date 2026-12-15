import type { Lesson } from "@tummy/shared";
import { afterText } from "../components/LessonRow";
import { Link } from "../components/Link";
import { Page } from "../components/Page";
import { fill } from "../plan/format";
import { lessonState } from "../plan/path";
import { en } from "../strings/en";

/**
 * A lesson that is not open yet (ADR 0013), reached by its address. Says which lessons open it
 * (or that it is not written yet),
 * and links to the lesson to do now (the next open one), so it is never a chain of dead ends.
 */
export function LockedLesson({
  lesson,
  lessons,
  done,
  start,
}: {
  lesson: Lesson;
  lessons: readonly Lesson[];
  /** IDs of lessons marked done: those are left out of "It opens after ...". */
  done: readonly string[];
  /** The next open lesson to do, if any. */
  start?: Lesson | undefined;
}) {
  // The same list as the lesson's row: written lessons still to do (ADR 0013, ADR 0017).
  const state = lessonState(lesson, lessons, done);
  const after = state.kind === "locked" ? state.after : [];
  return (
    <Page title={lesson.title} eyebrow={en.lessons.lockedTitle}>
      <p>
        {lesson.planned
          ? en.lessons.plannedBody
          : fill(en.lessons.lockedBody, { lessons: afterText(after) })}
      </p>
      {start ? (
        <Link to={`/lessons/${start.id}`} appearance="primary" block>
          {fill(en.lessons.lockedGo, { title: start.title })}
        </Link>
      ) : null}
      <Link to="/lessons">{en.lessons.backToList}</Link>
    </Page>
  );
}

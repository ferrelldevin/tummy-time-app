import type { Lesson } from "@tummy/shared";
import { afterText } from "../components/LessonRow";
import { Link } from "../components/Link";
import { Page } from "../components/Page";
import { fill } from "../plan/format";
import { en } from "../strings/en";

/**
 * A lesson that is not open yet (ADR 0013), reached by its address. Says which lesson opens it
 * and links there, instead of a dead end.
 */
export function LockedLesson({ lesson, lessons }: { lesson: Lesson; lessons: readonly Lesson[] }) {
  const after = lesson.opensAfter
    .map((id) => lessons.find((l) => l.id === id))
    .filter((l): l is Lesson => l !== undefined);
  const first = after[0];
  return (
    <Page title={lesson.title} eyebrow={en.lessons.lockedTitle}>
      <p>{fill(en.lessons.lockedBody, { lessons: afterText(after) })}</p>
      {first ? (
        <Link to={`/lessons/${first.id}`} appearance="primary" block>
          {fill(en.lessons.lockedGo, { title: first.title })}
        </Link>
      ) : null}
      <Link to="/lessons">{en.lessons.backToList}</Link>
    </Page>
  );
}

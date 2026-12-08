import type { Lesson } from "@tummy/shared";
import { Link as RouterLink } from "react-router";
import { fill } from "../plan/format";
import type { LessonState } from "../plan/path";
import { en } from "../strings/en";
import { Icon } from "./Icon";
import { Illustration } from "./Illustration";

/** Lesson titles for "Opens after ...": "What Is Tummy Time?" or "A or B". */
export function afterText(after: readonly Lesson[]): string {
  return after.map((l) => l.title).join(en.lessons.or);
}

/**
 * One lesson in a list: a small drawing, the title, time to read, and its state. A locked lesson
 * is not a link: it says which lesson opens it (ADR 0013).
 */
export function LessonRow({
  lesson,
  state,
  index,
}: {
  lesson: Lesson;
  state: LessonState;
  /** Its number in the plan, if it is in one. */
  index?: number;
}) {
  const done = state.kind === "done";
  const art = (
    <span className="lesson-row__art">
      <Illustration scene={lesson.illustration ?? "idea"} tone={lesson.order} />
      {done ? (
        <span className="lesson-row__check">
          <Icon name="check" size={18} />
        </span>
      ) : state.kind === "locked" ? (
        <span className="lesson-row__check lesson-row__lock">
          <Icon name="lock" size={18} />
        </span>
      ) : index !== undefined ? (
        <span className="lesson-row__num" aria-hidden="true">
          {index}
        </span>
      ) : null}
    </span>
  );

  if (state.kind === "locked") {
    return (
      <div className="lesson-row lesson-row--locked">
        {art}
        <span className="lesson-row__text">
          <span className="visually-hidden">{en.lessons.lockedLabel} </span>
          <span className="lesson-row__title">{lesson.title}</span>
          <span className="lesson-row__meta">
            {fill(en.lessons.opensAfter, { lessons: afterText(state.after) })}
          </span>
        </span>
      </div>
    );
  }

  return (
    <RouterLink
      to={`/lessons/${lesson.id}`}
      className={done ? "lesson-row lesson-row--done" : "lesson-row"}
    >
      {art}
      <span className="lesson-row__text">
        <span className="lesson-row__title">{lesson.title}</span>
        <span className="lesson-row__meta">
          {fill(en.plan.minutes, { n: lesson.minutes })}
          {done ? (
            <span className="tag tag--done">{en.lessons.doneTag}</span>
          ) : lesson.status === "placeholder" ? (
            <span className="tag tag--draft">{en.lessons.draftTag}</span>
          ) : null}
          {state.kind === "open" && state.pickOne ? (
            <span className="tag tag--pick">{en.lessons.pickOneTag}</span>
          ) : null}
          {state.kind === "extra" ? <span className="tag">{en.lessons.extraTag}</span> : null}
        </span>
      </span>
      <Icon name="arrowRight" />
    </RouterLink>
  );
}

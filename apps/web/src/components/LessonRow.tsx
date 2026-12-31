import type { Lesson } from "@tummy/shared";
import { Fragment } from "react";
import { Link as RouterLink } from "react-router";
import { fill } from "../plan/format";
import type { LessonState } from "../plan/path";
import { en } from "../strings/en";
import { Icon } from "./Icon";
import { Illustration } from "./Illustration";
import { Link } from "./Link";
import { DraftTag } from "./DraftTag";

/** Lesson titles for "Opens after ...": "What Is Tummy Time?", "A and B" or "A, B and C". */
export function afterText(after: readonly Lesson[]): string {
  const titles = after.map((l) => l.title);
  const last = titles.pop();
  if (last === undefined) return "";
  return titles.length === 0
    ? last
    : `${titles.join(en.lessons.listSeparator)}${en.lessons.and}${last}`;
}

/**
 * The same list as afterText, each title a link to its lesson, so the caregiver can go straight
 * to the lesson that opens the next one. A link to a lesson that is itself locked opens the locked
 * lesson screen, which says what it waits for in turn.
 */
export function AfterLinks({ after }: { after: readonly Lesson[] }) {
  return (
    <>
      {after.map((l, i) => (
        <Fragment key={l.id}>
          {i === 0 ? null : i === after.length - 1 ? en.lessons.and : en.lessons.listSeparator}
          <Link to={`/lessons/${l.id}`}>{l.title}</Link>
        </Fragment>
      ))}
    </>
  );
}

/**
 * One lesson in a list: a small drawing, the client's lesson number (or its place in the plan),
 * the title, time to read, and its state. A locked lesson is not a link: it says which lessons
 * open it, or "Not written yet" when it is not written yet (ADR 0013).
 */
export function LessonRow({
  lesson,
  state,
  index,
  next = false,
}: {
  lesson: Lesson;
  state: LessonState;
  /** Its number in the plan, if it is in one. */
  index?: number;
  /**
   * The next lesson to do in the plan: a lifted card with a clay ring, and aria-current="step",
   * so a screen reader says it is the current step too, not only the ring that shows it.
   */
  next?: boolean;
}) {
  const done = state.kind === "done";
  const art = (
    <span className="lesson-row__art">
      <Illustration scene={lesson.illustration ?? "idea"} tone={lesson.order} sizes="4.5rem" />
      {done ? (
        <span className="lesson-row__check">
          <Icon name="check" size={18} />
        </span>
      ) : state.kind === "locked" || state.kind === "planned" ? (
        <span className="lesson-row__check lesson-row__lock">
          <Icon name="lock" size={18} />
        </span>
      ) : (lesson.code ?? index) !== undefined ? (
        <span className="lesson-row__num" aria-hidden="true">
          {lesson.code ?? index}
        </span>
      ) : null}
    </span>
  );

  if (state.kind === "locked" || state.kind === "planned") {
    return (
      <div className="lesson-row lesson-row--locked">
        {art}
        <span className="lesson-row__text">
          <span className="visually-hidden">{en.lessons.lockedLabel} </span>
          <span className="lesson-row__title">{lesson.title}</span>
          <span className="lesson-row__meta">
            {state.kind === "planned"
              ? en.lessons.comingSoon
              : fill(en.lessons.opensAfter, { lessons: afterText(state.after) })}
          </span>
        </span>
      </div>
    );
  }

  const upNext = next && !done;
  return (
    <RouterLink
      to={`/lessons/${lesson.id}`}
      aria-current={upNext ? "step" : undefined}
      className={["lesson-row", done ? "lesson-row--done" : "", upNext ? "lesson-row--next" : ""]
        .filter(Boolean)
        .join(" ")}
    >
      {art}
      <span className="lesson-row__text">
        <span className="lesson-row__title">{lesson.title}</span>
        <span className="lesson-row__meta">
          {fill(en.plan.minutes, { n: lesson.minutes })}
          {done ? <span className="tag tag--done">{en.lessons.doneTag}</span> : null}
          {/* A done lesson is still a draft until a clinician signs it off, so both tags show. */}
          {lesson.status === "placeholder" ? <DraftTag /> : null}
        </span>
      </span>
      <Icon name="arrowRight" />
    </RouterLink>
  );
}

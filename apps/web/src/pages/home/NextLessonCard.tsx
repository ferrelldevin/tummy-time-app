import type { Lesson } from "@tummy/shared";
import { Link as RouterLink } from "react-router";
import { Icon } from "../../components/Icon";
import { Illustration } from "../../components/Illustration";
import { AfterLinks } from "../../components/LessonRow";
import { fill } from "../../plan/format";
import { lessonState, nextLesson, progress } from "../../plan/path";
import { planFor } from "../../plan/pathways";
import { usePlan } from "../../plan/store";
import { en } from "../../strings/en";
import { Progress } from "../Lessons";

/**
 * Home: the next open lesson in the plan, with progress (planned lessons are not counted yet). Shown only once
 * there is a plan. When nothing in the plan is open but written lessons in it are still locked, it
 * does not say "You finished your plan". It says which lesson each one waits for, with a link.
 * Since ADR 0017 a lesson that is not written yet never blocks, so each locked plan lesson waits
 * for written lessons only (path.test.ts checks this for every set of answers): written lessons
 * outside the plan, such as 2a for a baby born on time, or locked written lessons inside it.
 */
export function NextLessonCard({ lessons }: { lessons: readonly Lesson[] }) {
  const { profile, done } = usePlan();
  if (!profile) return null;
  const plan = planFor(profile, lessons);
  const steps = progress(plan, done);
  const next = nextLesson(plan, done, lessons);
  const waiting = next
    ? []
    : plan.flatMap((lesson) => {
        const state = lessonState(lesson, lessons, done);
        return state.kind === "locked" && state.after.length > 0
          ? [{ lesson, after: state.after }]
          : [];
      });
  const [opensBefore = "", opensRest = ""] = en.lessons.opensAfter.split("{lessons}");
  return (
    <section className="next-card" aria-labelledby="next-title">
      <div className="section-head">
        <h2 id="next-title">{en.home.nextTitle}</h2>
        <p className="section-head__meta">
          {fill(en.home.progress, { done: steps.done, total: steps.total })}
        </p>
      </div>
      <Progress value={steps.done} max={steps.total} />
      {next ? (
        <RouterLink to={`/lessons/${next.id}`} className="next-card__lesson">
          <Illustration scene={next.illustration ?? "idea"} tone={next.order} />
          <span className="next-card__body">
            <span className="next-card__text">
              <span className="next-card__title">{next.title}</span>
              <span className="next-card__goal">{next.goal}</span>
              <span className="next-card__meta">
                {fill(en.plan.minutes, { n: next.minutes })}
                {next.status === "placeholder" ? (
                  <span className="tag tag--draft">{en.lessons.draftTag}</span>
                ) : null}
              </span>
            </span>
            <span className="next-card__go" aria-hidden="true">
              <Icon name="arrowRight" />
            </span>
          </span>
        </RouterLink>
      ) : steps.done < steps.total ? (
        <>
          <p>{en.home.moreComing}</p>
          <ul className="next-card__waiting" role="list">
            {waiting.map(({ lesson, after }) => (
              <li key={lesson.id}>
                <span className="next-card__title">{lesson.title}</span>
                <span>
                  {opensBefore}
                  <AfterLinks after={after} />
                  {opensRest}
                </span>
              </li>
            ))}
          </ul>
        </>
      ) : (
        <p>{en.home.allDone}</p>
      )}
    </section>
  );
}

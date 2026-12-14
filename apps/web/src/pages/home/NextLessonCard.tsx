import type { Lesson } from "@tummy/shared";
import { Link as RouterLink } from "react-router";
import { Icon } from "../../components/Icon";
import { Illustration } from "../../components/Illustration";
import { fill } from "../../plan/format";
import { nextLesson, progress } from "../../plan/path";
import { planFor } from "../../plan/pathways";
import { usePlan } from "../../plan/store";
import { en } from "../../strings/en";
import { Progress } from "../Lessons";

/**
 * Home: the next open lesson in the plan, with progress (planned lessons are not counted yet). Shown only once
 * there is a plan. When nothing in the plan is open but written lessons in it are still locked, it
 * does not say "You finished your plan". Since ADR 0017 a lesson that is not written yet never
 * blocks, so that happens only when a plan lesson waits for a lesson outside the plan.
 */
export function NextLessonCard({ lessons }: { lessons: readonly Lesson[] }) {
  const { profile, done } = usePlan();
  if (!profile) return null;
  const plan = planFor(profile, lessons);
  const steps = progress(plan, done);
  const next = nextLesson(plan, done, lessons);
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
        </RouterLink>
      ) : (
        <p>{steps.done < steps.total ? en.home.moreComing : en.home.allDone}</p>
      )}
    </section>
  );
}

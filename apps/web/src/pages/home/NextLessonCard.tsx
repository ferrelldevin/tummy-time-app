import type { Lesson } from "@tummy/shared";
import { DraftTag } from "../../components/DraftTag";
import { Icon } from "../../components/Icon";
import { Illustration } from "../../components/Illustration";
import { AfterLinks } from "../../components/LessonRow";
import { Link } from "../../components/Link";
import { fill } from "../../plan/format";
import { lessonState, nextLesson, progress } from "../../plan/path";
import { planForAll } from "../../plan/pathways";
import { allAnswers, usePlan } from "../../plan/store";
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
  const planState = usePlan();
  const { done } = planState;
  const answers = allAnswers(planState);
  if (answers.length === 0) return null;
  const plan = planForAll(answers, lessons);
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
  const head = (
    <>
      <Progress value={steps.done} max={steps.total} />
      <p className="next-card__count">
        {fill(en.home.progress, { done: steps.done, total: steps.total })}
      </p>
    </>
  );
  return (
    <section
      className={next ? "next-card next-card--lesson" : "next-card"}
      aria-labelledby="next-title"
    >
      {next ? (
        // A small photo beside the words, as on "Make it yours" (Devin's pick for that card, Dec
        // 30: the photo on top "takes up a lot of space"). Under them, the progress and Start.
        <>
          <div className="next-card__top">
            <Illustration scene={next.illustration ?? "idea"} tone={next.order} sizes="6.5rem" />
            <div className="next-card__body">
              <div className="next-card__kicker">
                <h2 id="next-title">{en.home.nextTitle}</h2>
                <span aria-hidden="true">·</span>
                <span>{fill(en.plan.minutes, { n: next.minutes })}</span>
              </div>
              <p className="next-card__title" id="next-lesson-title">
                {next.title}
              </p>
              <p className="next-card__goal">{next.goal}</p>
              {next.status === "placeholder" ? (
                <p className="next-card__meta">
                  <DraftTag />
                </p>
              ) : null}
            </div>
          </div>
          <div className="next-card__foot">
            <div className="next-card__progress">{head}</div>
            <Link
              to={`/lessons/${next.id}`}
              appearance="primary"
              className="next-card__start"
              aria-describedby="next-lesson-title"
            >
              <Icon name="play" filled />
              {en.home.startLesson}
            </Link>
          </div>
        </>
      ) : steps.done < steps.total ? (
        <>
          <h2 id="next-title">{en.home.nextTitle}</h2>
          {head}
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
        <>
          <h2 id="next-title">{en.home.nextTitle}</h2>
          {head}
          <p>{en.home.allDone}</p>
        </>
      )}
    </section>
  );
}

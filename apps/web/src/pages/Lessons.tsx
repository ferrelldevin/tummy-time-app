import { lazy, Suspense } from "react";
import type { Lesson } from "@tummy/shared";
import { Illustration } from "../components/Illustration";
import { LessonRow } from "../components/LessonRow";
import { Link } from "../components/Link";
import { Page } from "../components/Page";
import { EmptyState } from "../components/StateViews";
import { fill } from "../plan/format";
import { Dots } from "../components/Dots";
import { DraftBadge, hasDraftLessons } from "../components/DraftBadge";
import { lessonState, nextLesson, progress } from "../plan/path";
import { planForAll } from "../plan/pathways";
import { allAnswers, usePlan } from "../plan/store";
import { useOptionalSession } from "../session";
import { en } from "../strings/en";

const GettingStartedLink = lazy(() =>
  import("./log/LogRoutes").then((m) => ({ default: m.GettingStartedLink })),
);

/**
 * The lessons. With answers from "Getting started", the caregiver's plan comes first, with
 * progress, then every other lesson. Every draft shows the Draft tag, and with any draft the Draft
 * badge at the foot of the screen opens the full sentence (components/DraftBadge.tsx), as on Home.
 * Locked lessons say what opens
 * them, and lessons not written yet say "Not written yet" (ADR 0013).
 */
export function Lessons({ lessons }: { lessons: readonly Lesson[] }) {
  const planState = usePlan();
  const { done } = planState;
  const answers = allAnswers(planState);
  const hasPlan = answers.length > 0;
  const signedIn = useOptionalSession()?.status === "signedIn";
  const setUpLink = (
    <Link to="/getting-started" appearance="primary">
      {en.lessons.setUpButton}
    </Link>
  );
  if (lessons.length === 0) {
    return (
      <Page title={en.lessons.title}>
        <EmptyState title={en.lessons.emptyTitle} body={en.lessons.emptyBody} />
      </Page>
    );
  }
  const plan = hasPlan ? planForAll(answers, lessons) : [];
  const others = lessons.filter((l) => !plan.includes(l));
  const steps = progress(plan, done);
  const upNext = nextLesson(plan, done, lessons);

  return (
    <Page title={en.lessons.title}>
      {hasPlan ? (
        <section className="stack" aria-labelledby="your-plan">
          <div className="section-head">
            <h2 id="your-plan">{en.lessons.yourPlan}</h2>
            <p className="section-head__meta">
              {fill(en.home.progress, { done: steps.done, total: steps.total })}
            </p>
          </div>
          <Progress value={steps.done} max={steps.total} />
          <ol className="lesson-rows lesson-rows--journey" role="list">
            {plan.map((lesson, i) => (
              <li key={lesson.id}>
                <LessonRow
                  lesson={lesson}
                  state={lessonState(lesson, lessons, done)}
                  index={i + 1}
                  next={lesson === upNext}
                />
              </li>
            ))}
          </ol>
        </section>
      ) : (
        <section className="soft-card soft-card--teal setup-card">
          <Illustration scene="path" className="setup-card__art" />
          <div className="stack">
            <p>{en.lessons.setUp}</p>
            {signedIn ? (
              // With two or more babies, it names the picked baby (ADR 0026).
              <Suspense fallback={setUpLink}>
                <GettingStartedLink appearance="primary">
                  {en.lessons.setUpButton}
                </GettingStartedLink>
              </Suspense>
            ) : (
              setUpLink
            )}
          </div>
        </section>
      )}
      {others.length > 0 ? (
        <section className="stack" aria-labelledby="all-lessons">
          <h2 id="all-lessons">{hasPlan ? en.lessons.other : en.lessons.all}</h2>
          <ul className="lesson-rows" role="list">
            {others.map((lesson) => (
              <li key={lesson.id}>
                <LessonRow lesson={lesson} state={lessonState(lesson, lessons, done)} />
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      {/* The full draft sentence, one tap away for sighted people, as on Home: the badge left the
          header (Dec 30), and each card's tag shows only the word. */}
      {hasDraftLessons(lessons) ? (
        <div className="page-draft">
          <DraftBadge draft />
        </div>
      ) : null}
    </Page>
  );
}

/** Progress dots. The words next to them say the same thing, so they are hidden from screen readers. */
export function Progress({ value, max }: { value: number; max: number }) {
  return <Dots done={value} total={max} />;
}

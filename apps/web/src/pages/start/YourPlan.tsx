import type { Lesson } from "@tummy/shared";
import { Navigate } from "react-router";
import { Alert } from "../../components/Alert";
import { DraftBadge, hasDraftLessons } from "../../components/DraftBadge";
import { Illustration } from "../../components/Illustration";
import { LessonRow } from "../../components/LessonRow";
import { Link } from "../../components/Link";
import { Page } from "../../components/Page";
import { correctedAgeText } from "../../plan/format";
import { lessonState, nextLesson } from "../../plan/path";
import { lazy, Suspense } from "react";
import { planForAll } from "../../plan/pathways";
import {
  allAnswers,
  currentAnswers,
  usePlan,
  weeksSince,
  type BabyAnswers,
} from "../../plan/store";
import { useOptionalSession } from "../../session";
import { en } from "../../strings/en";

/** "Your plan": the corrected age range and the lessons picked from the answers. */
export function YourPlan({ lessons }: { lessons: readonly Lesson[] }) {
  const planState = usePlan();
  const signedIn = useOptionalSession()?.status === "signedIn";
  const { done } = planState;
  const answers = allAnswers(planState);
  const current = currentAnswers(planState);
  if (answers.length === 0) return <Navigate to="/getting-started" replace />;
  // One plan for every baby (ADR 0026).
  const plan = planForAll(answers, lessons);
  const next = nextLesson(plan, done, lessons) ?? plan[0];
  const single = current ? <AgeCard answers={current} /> : null;
  // The baby code (log sync included) loads only for someone signed in to a family with babies'
  // answers here; a phone whose session ended keeps its plan but needs none of it.
  // A pick means the family's babies are known, even when no baby has answers yet (after "Not
  // now" on Home): then each baby's line offers its 4 questions.
  const withBabies =
    signedIn && (Object.keys(planState.babyAnswers).length > 0 || planState.pickedBabyId !== null);

  return (
    <Page title={en.plan.title}>
      <Illustration scene="path" className="hero-art" />
      <p className="lead">{en.plan.intro}</p>
      <Alert kind="info">{en.plan.draft}</Alert>
      {/* A family with two or more babies sees one age line per baby. */}
      {withBabies ? (
        <Suspense fallback={single}>
          <PlanAges single={single} />
        </Suspense>
      ) : (
        single
      )}
      <section className="stack" aria-labelledby="plan-lessons">
        <h2 id="plan-lessons">{en.plan.lessonsTitle}</h2>
        <ol className="lesson-rows lesson-rows--journey" role="list">
          {plan.map((lesson, i) => (
            <li key={lesson.id}>
              <LessonRow
                lesson={lesson}
                state={lessonState(lesson, lessons, done)}
                index={i + 1}
                next={lesson === next}
              />
            </li>
          ))}
        </ol>
      </section>
      {next ? (
        <Link to={`/lessons/${next.id}`} appearance="primary" block large>
          {done.length === 0 ? en.plan.startFirst : en.plan.continue}
        </Link>
      ) : null}
      {/* With two or more babies it names the picked baby; each baby's line also has its own. */}
      {withBabies ? (
        <Suspense fallback={<Link to="/getting-started">{en.plan.change}</Link>}>
          <GettingStartedLink>{en.plan.change}</GettingStartedLink>
        </Suspense>
      ) : (
        <Link to="/getting-started">{en.plan.change}</Link>
      )}
      {/* The full draft sentence, one tap away for sighted people, as on Lessons: each card's tag
          shows only the word. */}
      {hasDraftLessons(plan) ? (
        <div className="page-draft">
          <DraftBadge draft />
        </div>
      ) : null}
    </Page>
  );
}

const PlanAges = lazy(() => import("../log/LogRoutes").then((m) => ({ default: m.PlanAges })));
const GettingStartedLink = lazy(() =>
  import("../log/LogRoutes").then((m) => ({ default: m.GettingStartedLink })),
);

/** One baby's corrected age, or this phone's own: the range moves on by the weeks since. */
export function AgeCard({ answers }: { answers: BabyAnswers }) {
  const age = correctedAgeText(answers.profile, weeksSince(answers.week));
  return (
    <section className="soft-card soft-card--sun stack" aria-labelledby="corrected-title">
      <h2 id="corrected-title">{en.plan.correctedTitle}</h2>
      <p className="big-number">{age.long}</p>
      {age.short ? <p>{en.plan.correctedRough}</p> : null}
      <p className="fine-print">{en.plan.correctedWhat}</p>
    </section>
  );
}

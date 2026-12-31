import type { Lesson } from "@tummy/shared";
import { LessonRow } from "../../components/LessonRow";
import { Link } from "../../components/Link";
import { lessonState, nextLesson } from "../../plan/path";
import { planForAll } from "../../plan/pathways";
import { allAnswers, usePlan } from "../../plan/store";
import { en } from "../../strings/en";

/** How many lesson rows Home shows; "See all lessons" opens the rest. The studio shows four. */
export const YOUR_LESSONS_SHOWN = 4;

/**
 * Home's "Your lessons" (the design studio's "journey"): a short list of lesson rows, each with its
 * state (done, up next, open or locked), and a link to all of them. With a plan, the rows are the
 * plan's, in plan order, and the four shown keep the next lesson in view (two before it when there
 * are two). Before there is a plan, the first four lessons.
 */
export function YourLessons({ lessons }: { lessons: readonly Lesson[] }) {
  const planState = usePlan();
  const { done } = planState;
  const answers = allAnswers(planState);
  const plan = answers.length > 0 ? planForAll(answers, lessons) : [];
  const list = plan.length > 0 ? plan : lessons;
  if (list.length === 0) return null;
  const upNext = plan.length > 0 ? nextLesson(plan, done, lessons) : undefined;
  const at = upNext ? list.indexOf(upNext) : 0;
  const start = Math.max(0, Math.min(at - 2, list.length - YOUR_LESSONS_SHOWN));
  const shown = list.slice(start, start + YOUR_LESSONS_SHOWN);
  return (
    <section className="stack your-lessons" aria-labelledby="journey-title">
      <div className="section-head">
        <h2 id="journey-title">{en.home.journeyTitle}</h2>
        <Link to="/lessons" className="section-head__link">
          {en.home.seeAllLessons}
        </Link>
      </div>
      <ol className="lesson-rows lesson-rows--journey" role="list">
        {shown.map((lesson, i) => (
          <li key={lesson.id}>
            {plan.length > 0 ? (
              <LessonRow
                lesson={lesson}
                state={lessonState(lesson, lessons, done)}
                index={start + i + 1}
                next={lesson === upNext}
              />
            ) : (
              <LessonRow lesson={lesson} state={lessonState(lesson, lessons, done)} />
            )}
          </li>
        ))}
      </ol>
    </section>
  );
}

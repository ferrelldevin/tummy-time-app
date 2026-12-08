import { useParams, useSearchParams } from "react-router";
import { lessonIndex } from "../content/lessons";
import { isOpen, nextLesson } from "../plan/path";
import { planFor, tagsFor } from "../plan/pathways";
import { usePlan } from "../plan/store";
import { ActivityCheckIn } from "./ActivityCheckIn";
import { GuidedLesson } from "./GuidedLesson";
import { Lessons } from "./Lessons";
import { LessonView } from "./LessonView";
import { LockedLesson } from "./LockedLesson";
import { NotFound } from "./NotFound";
import { NextLessonCard } from "./home/NextLessonCard";
import { YourPlan } from "./start/YourPlan";

/** Route screens that bring the bundled content files to the presentational screens. */
export function LessonsRoute() {
  return <Lessons lessons={lessonIndex.lessons} />;
}

export function LessonRoute() {
  const { id } = useParams();
  const [search] = useSearchParams();
  const { profile, done } = usePlan();
  const all = lessonIndex.lessons;
  const lesson = all.find((l) => l.id === id);
  if (!lesson) return <NotFound />;
  // A locked lesson opened by its address (a bookmark, a shared link) says what opens it.
  if (!isOpen(lesson, done)) return <LockedLesson lesson={lesson} lessons={all} />;
  // "Next" follows the caregiver's plan when the lesson is in it, else the list order. It is the
  // next lesson that will be open once this one is done (ADR 0013): first among those after this
  // one, else any earlier one still to do.
  const plan = profile ? planFor(profile, all) : [];
  const order = plan.some((l) => l.id === lesson.id) ? plan : all;
  const at = order.findIndex((l) => l.id === lesson.id);
  const doneAfter = [...done, lesson.id];
  const tags = profile ? tagsFor(profile) : new Set<string>();
  const next =
    nextLesson(order.slice(at + 1), doneAfter, tags) ??
    nextLesson(
      order.filter((l) => l.id !== lesson.id),
      doneAfter,
      tags,
    );
  return (
    <>
      {lesson.screens ? (
        <GuidedLesson
          key={`${lesson.id}-${search.get("step") ?? ""}`}
          lesson={lesson}
          screens={lesson.screens}
          next={next}
          step={search.get("step")}
        />
      ) : (
        <LessonView key={lesson.id} lesson={lesson} next={next} />
      )}
      <ActivityCheckIn key={`check-in-${lesson.id}`} lessons={all} currentLessonId={lesson.id} />
    </>
  );
}

export function YourPlanRoute() {
  return <YourPlan lessons={lessonIndex.lessons} />;
}

/** Home's "Your next lesson" card. Lives here so Home does not load the lesson files itself. */
export function NextLessonRoute() {
  return <NextLessonCard lessons={lessonIndex.lessons} />;
}

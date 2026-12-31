import { useParams, useSearchParams } from "react-router";
import { DraftBadge, hasDraftLessons } from "../components/DraftBadge";
import { lessonIndex } from "../content/lessons";
import { isOpen, nextLesson } from "../plan/path";
import { planForAll } from "../plan/pathways";
import { allAnswers, usePlan } from "../plan/store";
import { ActivityCheckIn } from "./ActivityCheckIn";
import { GuidedLesson } from "./GuidedLesson";
import { Lessons } from "./Lessons";
import { LessonView } from "./LessonView";
import { LockedLesson } from "./LockedLesson";
import { NotFound } from "./NotFound";
import { NextLessonCard } from "./home/NextLessonCard";
import { YourLessons } from "./home/YourLessons";
import { YourPlan } from "./start/YourPlan";

/** Route screens that bring the bundled content files to the presentational screens. */
export function LessonsRoute() {
  return <Lessons lessons={lessonIndex.lessons} />;
}

export function LessonRoute() {
  const { id } = useParams();
  const [search] = useSearchParams();
  const planState = usePlan();
  const { done } = planState;
  const answers = allAnswers(planState);
  const all = lessonIndex.lessons;
  const lesson = all.find((l) => l.id === id);
  if (!lesson) return <NotFound />;
  // A locked lesson opened by its address (a bookmark, a shared link) says what opens it.
  // A lesson already done stays open, even if the path changed after it was done.
  if (!done.includes(lesson.id) && !isOpen(lesson, done, all)) {
    const plan = answers.length > 0 ? planForAll(answers, all) : all;
    return (
      <LockedLesson lesson={lesson} lessons={all} done={done} start={nextLesson(plan, done, all)} />
    );
  }
  // "Next" follows the caregiver's plan when the lesson is in it, else the list order. It is the
  // next open lesson still to do (ADR 0013), first among those after this one, else any earlier
  // one. It uses the real done list, so it never points at a lesson this one has not opened yet;
  // once "Finish" marks this lesson done, the plan store updates and Next moves on with it.
  const plan = answers.length > 0 ? planForAll(answers, all) : [];
  const order = plan.some((l) => l.id === lesson.id) ? plan : all;
  const at = order.findIndex((l) => l.id === lesson.id);
  const next =
    nextLesson(order.slice(at + 1), done, all) ??
    nextLesson(
      order.filter((l) => l.id !== lesson.id),
      done,
      all,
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

/**
 * Home's "Your next lesson" card (the design studio's "hero") and "Your lessons" list (its
 * "journey"). They live here so Home does not load the lesson files itself.
 */
export function NextLessonRoute() {
  return <NextLessonCard lessons={lessonIndex.lessons} />;
}

export function YourLessonsRoute() {
  return <YourLessons lessons={lessonIndex.lessons} />;
}

/**
 * Home's Draft badge (components/DraftBadge.tsx). Lives here because it needs to know
 * whether any lesson is still a draft.
 */
export function DraftBadgeRoute() {
  return <DraftBadge draft={hasDraftLessons(lessonIndex.lessons)} />;
}

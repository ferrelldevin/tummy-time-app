import { useEffect, useMemo, useRef, useState } from "react";
import type { Lesson } from "@tummy/shared";
import { DoneToast } from "../components/DoneToast";
import { Icon } from "../components/Icon";
import { LessonVideo } from "../components/LessonVideo";
import { Link } from "../components/Link";
import { Markdown } from "../components/Markdown";
import { Page } from "../components/Page";
import { PhotoSlot } from "../components/PhotoSlot";
import { QuickCheck } from "../components/QuickCheck";
import { StepList } from "../components/StepList";
import { Button } from "../components/Button";
import { fill } from "../plan/format";
import { planStore, usePlan } from "../plan/store";
import { en } from "../strings/en";
import { lessonEvents } from "../study/events";
import { DraftBadge } from "../components/DraftBadge";
import { DraftTag } from "../components/DraftTag";

/**
 * One lesson: a drawing, the goal, the video (or its empty slot until the client records it),
 * the steps, quick checks, then "Mark as done" and the next lesson. A draft shows the Draft tag
 * under the drawing, and the Draft badge at the foot of the screen opens the full sentence
 * (components/DraftBadge.tsx), as on Home.
 * Every lesson ends with where to get help.
 */
export function LessonView({ lesson, next }: { lesson: Lesson; next?: Lesson | undefined }) {
  const { done } = usePlan();
  const isDone = done.includes(lesson.id);
  const [justDone, setJustDone] = useState(false);
  const doneNote = useRef<HTMLParagraphElement>(null);
  // Research events (Block 10): record nothing unless the study is on and the caregiver consented.
  const events = useMemo(() => lessonEvents(lesson), [lesson]);
  useEffect(() => {
    events.start();
  }, [events]);
  // The "Mark as done" button goes away when pressed, so focus moves to the sentence that
  // replaces it instead of falling to the top of the page.
  useEffect(() => {
    if (justDone) doneNote.current?.focus();
  }, [justDone]);

  return (
    <Page title={lesson.title}>
      <figure className="lesson-hero">
        {/* A photo frame: the drawing until the client sends a photo for this lesson. */}
        <PhotoSlot scene={lesson.illustration ?? "idea"} tone={lesson.order} />
        <figcaption className="lesson-hero__meta">
          <span>
            <Icon name="clock" size={18} /> {fill(en.lessons.minutes, { n: lesson.minutes })}
          </span>
          {lesson.status === "placeholder" ? <DraftTag /> : null}
        </figcaption>
      </figure>
      <section className="soft-card soft-card--teal">
        <h2 className="kicker">{en.lessons.goal}</h2>
        <p className="lead">{lesson.goal}</p>
      </section>

      <LessonVideo
        videoUrl={lesson.videoUrl}
        captionsUrl={lesson.captionsUrl}
        transcript={lesson.transcript}
        videoPlanned={lesson.videoPlanned}
        scene={lesson.illustration ?? "idea"}
        tone={lesson.order + 1}
        headingId="lesson-video"
        onMedia={events.media}
      />

      <div className="lesson-body">
        <Markdown source={lesson.body} />
      </div>

      {lesson.steps.length > 0 ? (
        <section className="stack" aria-labelledby="lesson-steps">
          <h2 id="lesson-steps">{en.lessons.steps}</h2>
          <StepList steps={lesson.steps} />
        </section>
      ) : null}

      {lesson.checks.length > 0 ? (
        <section className="stack" aria-labelledby="lesson-checks">
          <div>
            <h2 id="lesson-checks">{en.lessons.checkTitle}</h2>
            <p className="fine-print">{en.lessons.checkIntro}</p>
          </div>
          {lesson.checks.map((check, i) => (
            <QuickCheck
              key={`${lesson.id}-${String(i)}`}
              check={check}
              number={i + 1}
              onAnswer={(choice) => {
                events.answer(`check-${String(i + 1)}`, choice);
              }}
            />
          ))}
        </section>
      ) : null}

      <div className="lesson-end stack">
        {/* Focus moves to this sentence when it appears, so a screen reader reads it once. It is
            not also a live region: that would read it twice. */}
        <div>
          {isDone ? (
            <p
              ref={doneNote}
              tabIndex={-1}
              className={justDone ? "done-note done-note--pop" : "done-note"}
            >
              <span className="done-note__icon">
                <Icon name="check" />
              </span>
              {en.lessons.markedDone}
            </p>
          ) : null}
          {justDone ? <DoneToast /> : null}
        </div>
        {isDone ? null : (
          <Button
            block
            large
            onClick={() => {
              planStore.markDone(lesson.id);
              events.finish();
              setJustDone(true);
            }}
          >
            <Icon name="check" />
            {en.lessons.markDone}
          </Button>
        )}
        {next ? (
          <Link to={`/lessons/${next.id}`} appearance={isDone ? "primary" : "secondary"} block>
            {en.lessons.next}: {next.title}
          </Link>
        ) : null}
      </div>

      <p>{en.lessons.getHelp}</p>
      <Link to="/when-to-call" appearance="secondary" block>
        {en.nav.whenToCall}
      </Link>
      <Link to="/lessons">{en.lessons.backToList}</Link>
      {/* The full draft sentence, one tap away for sighted people, as on Home: the badge left the
          header (Dec 30), and the tag above shows only the word. */}
      {lesson.status === "placeholder" ? (
        <div className="page-draft">
          <DraftBadge draft />
        </div>
      ) : null}
    </Page>
  );
}

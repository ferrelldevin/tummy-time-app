import { useEffect, useId, useMemo, useRef, useState } from "react";
import type { Lesson, LessonScreen } from "@tummy/shared";
import { Alert } from "../components/Alert";
import { Button } from "../components/Button";
import { Icon } from "../components/Icon";
import { Illustration } from "../components/Illustration";
import { LessonVideo } from "../components/LessonVideo";
import { Link } from "../components/Link";
import { Page } from "../components/Page";
import { fill } from "../plan/format";
import { howChoices, planStore, usePlan, type How } from "../plan/store";
import { en } from "../strings/en";
import { lessonEvents } from "../study/events";

type Screen<T extends LessonScreen["type"]> = Extract<LessonScreen, { type: T }>;

/** The screen a link can open on, such as "Try it now" from the check-in (?step=try). */
export function startIndex(screens: LessonScreen[], step: string | null): number {
  if (!step) return 0;
  const i = screens.findIndex((s) => s.type === step);
  return i < 0 ? 0 : i;
}

/**
 * A guided lesson (ADR 0011): one screen at a time, in the client's pattern. Learn, practice by
 * sorting pictures, remember, try it with your baby, finish. Picture-sort answers are not saved.
 * The "Try it" result is saved on this phone only (docs/data-map.md). A draft lesson shows the
 * draft label on every screen, because a caregiver may never see the first one.
 */
export function GuidedLesson({
  lesson,
  screens,
  next,
  step = null,
}: {
  lesson: Lesson;
  screens: LessonScreen[];
  next?: Lesson | undefined;
  step?: string | null;
}) {
  const [index, setIndex] = useState(() => startIndex(screens, step));
  const heading = useRef<HTMLHeadingElement>(null);
  const moved = useRef(false);
  const screen = screens[index];
  // Research events (Block 10): record nothing unless the study is on and the caregiver consented.
  const events = useMemo(() => lessonEvents(lesson), [lesson]);
  useEffect(() => {
    events.start();
  }, [events]);
  useEffect(() => {
    events.screen(index + 1);
  }, [events, index]);

  // A new screen inside the lesson: move focus to its heading, so a screen reader announces it
  // and a keyboard user starts at the top. Not on the first screen, where the Page h1 has focus.
  // Back on the first screen, which has no heading of its own, focus goes to the lesson's
  // visible h1 (a hidden heading would leave a sighted keyboard user with no focus ring).
  useEffect(() => {
    if (!moved.current) return;
    const target = heading.current ?? document.querySelector<HTMLElement>("main h1");
    const scroller = target?.closest(".app-scroll");
    if (scroller) scroller.scrollTop = 0;
    target?.focus();
  }, [index]);

  const go = (to: number) => {
    moved.current = true;
    setIndex(Math.max(0, Math.min(screens.length - 1, to)));
  };
  const forward = () => {
    go(index + 1);
  };

  if (!screen) return null;
  const tone = lesson.order;

  return (
    <Page title={lesson.title}>
      {lesson.status === "placeholder" ? <Alert kind="info">{en.draftLabel}</Alert> : null}
      <Progress n={index + 1} total={screens.length} />

      <div className="guided">
        {screen.type === "intro" ? (
          <section className="guided__screen stack">
            <Illustration scene={screen.picture ?? "guide"} tone={tone} />
            <p className="lead">{screen.text}</p>
            <Button block large onClick={forward}>
              {en.guided.start}
            </Button>
          </section>
        ) : null}

        {screen.type === "learn" ? (
          <LearnScreen
            screen={screen}
            headingRef={heading}
            tone={tone}
            practiceNext={screens[index + 1]?.type === "sort"}
            onNext={forward}
            onMedia={events.media}
          />
        ) : null}

        {screen.type === "sort" ? (
          <SortScreen
            key={index}
            screen={screen}
            headingRef={heading}
            tone={tone}
            onNext={forward}
            onAnswer={(item, group) => {
              events.answer(`picture-${String(item + 1)}`, screen.groups.indexOf(group));
            }}
          />
        ) : null}

        {screen.type === "remember" ? (
          <section className="guided__screen stack">
            <h2 ref={heading} tabIndex={-1}>
              {en.guided.rememberTitle}
            </h2>
            <div className="remember">
              {screen.panels.map((panel, i) => (
                <div key={i} className="remember__panel">
                  {panel.picture ? <Illustration scene={panel.picture} tone={tone + i} /> : null}
                  <h3>{panel.heading}</h3>
                  <p>{panel.text}</p>
                </div>
              ))}
            </div>
            {screen.note ? <Alert kind="info">{screen.note}</Alert> : null}
            <Button block large onClick={forward}>
              {en.guided.gotIt}
            </Button>
          </section>
        ) : null}

        {screen.type === "try" ? (
          <TryScreen
            screen={screen}
            lessonId={lesson.id}
            events={events}
            headingRef={heading}
            tone={tone}
            onNext={forward}
          />
        ) : null}

        {screen.type === "finish" ? (
          <FinishScreen
            screen={screen}
            lesson={lesson}
            next={next}
            headingRef={heading}
            tone={tone}
            onFinish={events.finish}
          />
        ) : null}
      </div>

      {index > 0 && screen.type !== "finish" ? (
        <Button
          variant="secondary"
          onClick={() => {
            go(index - 1);
          }}
        >
          {en.guided.back}
        </Button>
      ) : null}
    </Page>
  );
}

/** "Step 2 of 6" in words, with a bar for sighted people that a screen reader skips. */
function Progress({ n, total }: { n: number; total: number }) {
  return (
    <div className="guided-progress">
      <p className="guided-progress__text">{fill(en.guided.progress, { n, total })}</p>
      <div className="guided-progress__bar" aria-hidden="true">
        <span style={{ width: `${String((n / total) * 100)}%` }} />
      </div>
    </div>
  );
}

type HeadingRef = React.RefObject<HTMLHeadingElement | null>;

function LearnScreen({
  screen,
  headingRef,
  tone,
  practiceNext,
  onNext,
  onMedia,
}: {
  screen: Screen<"learn">;
  headingRef: HeadingRef;
  tone: number;
  practiceNext: boolean;
  onNext: () => void;
  onMedia: (action: "play" | "transcript") => void;
}) {
  const videoId = useId();
  return (
    <section className="guided__screen stack">
      <h2 ref={headingRef} tabIndex={-1}>
        {screen.heading}
      </h2>
      <p className="lead">{screen.text}</p>
      <LessonVideo
        videoUrl={screen.videoUrl}
        captionsUrl={screen.captionsUrl}
        transcript={screen.transcript}
        videoPlanned={screen.videoPlanned}
        scene="mat"
        tone={tone}
        headingId={videoId}
        onMedia={onMedia}
      />
      <Button block large onClick={onNext}>
        {practiceNext ? en.guided.practice : en.guided.next}
      </Button>
    </section>
  );
}

/**
 * Sort pictures into groups, one at a time. Every answer gets kind feedback and the right group,
 * there is no score and no failure screen, and nothing is saved.
 */
function SortScreen({
  screen,
  headingRef,
  tone,
  onNext,
  onAnswer,
}: {
  screen: Screen<"sort">;
  headingRef: HeadingRef;
  tone: number;
  onNext: () => void;
  /** A picture was sorted: which picture (from 0) and the group picked. */
  onAnswer: (item: number, group: string) => void;
}) {
  const [item, setItem] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const name = useId();
  const current = screen.items[item];
  const pictureLabel = useRef<HTMLParagraphElement>(null);
  if (!current) return null;
  const last = item === screen.items.length - 1;
  const right = picked === current.answer;

  return (
    <section className="guided__screen stack">
      <h2 ref={headingRef} tabIndex={-1}>
        {screen.question}
      </h2>
      <p ref={pictureLabel} tabIndex={-1} className="guided-progress__text">
        {fill(en.guided.sortProgress, { n: item + 1, total: screen.items.length })}
      </p>
      <Illustration
        className="sort__picture"
        scene={current.picture}
        tone={tone + item}
        alt={current.alt}
      />
      <fieldset className="check">
        <legend className="visually-hidden">{en.guided.sortPick}</legend>
        <div className="check__choices">
          {screen.groups.map((group) => {
            const chosen = picked === group;
            const state = !chosen
              ? ""
              : group === current.answer
                ? " check__choice--right"
                : " check__choice--wrong";
            return (
              <label key={group} className={`check__choice${state}`}>
                <input
                  type="radio"
                  name={`${name}-${String(item)}`}
                  className="choice__input"
                  checked={chosen}
                  onChange={() => {
                    setPicked(group);
                    onAnswer(item, group);
                  }}
                />
                <span className="check__mark" aria-hidden="true">
                  {chosen ? <Icon name={right ? "check" : "close"} size={16} /> : null}
                </span>
                <span>{group}</span>
              </label>
            );
          })}
        </div>
        <div className="check__feedback" role="status">
          {picked === null ? null : (
            <p className={right ? "check__result check__result--right" : "check__result"}>
              <strong>
                {right
                  ? en.guided.sortRight
                  : fill(en.guided.sortAnswer, { answer: current.answer })}
              </strong>{" "}
              {current.explain}
            </p>
          )}
        </div>
      </fieldset>
      {picked === null ? null : (
        <Button
          block
          large
          onClick={() => {
            if (last) {
              onNext();
              return;
            }
            setItem(item + 1);
            setPicked(null);
            // The picture changed but the screen did not: say which picture this is now.
            requestAnimationFrame(() => pictureLabel.current?.focus());
          }}
        >
          {last ? en.guided.sortDone : en.guided.sortNext}
        </Button>
      )}
    </section>
  );
}

/**
 * One activity to try with the baby. "I did it!" asks how it went (optional, four fixed choices).
 * "Later" saves it, and a gentle check-in asks once on a later visit (ActivityCheckIn).
 */
function TryScreen({
  screen,
  lessonId,
  events,
  headingRef,
  tone,
  onNext,
}: {
  screen: Screen<"try">;
  lessonId: string;
  events: ReturnType<typeof lessonEvents>;
  headingRef: HeadingRef;
  tone: number;
  onNext: () => void;
}) {
  const [asking, setAsking] = useState(false);
  useEffect(() => {
    events.offered();
  }, [events]);
  const howHeading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (asking) howHeading.current?.focus();
  }, [asking]);

  const done = (how?: How) => {
    planStore.saveActivity(lessonId, "done", how);
    if (how) events.how(how);
    onNext();
  };

  return (
    <section className="guided__screen stack">
      <p className="kicker">{en.guided.tryKicker}</p>
      <h2 ref={headingRef} tabIndex={-1}>
        {screen.heading}
      </h2>
      {screen.picture ? <Illustration scene={screen.picture} tone={tone} /> : null}
      <p className="lead">{screen.text}</p>
      {screen.careTeam ? (
        <p className="steps__item steps__item--gap">
          <strong>{en.lessons.careTeamNote}:</strong> {screen.careTeam}
        </p>
      ) : null}
      {asking ? (
        <HowItWent
          headingRef={howHeading}
          onPick={done}
          onSkip={() => {
            done();
          }}
        />
      ) : (
        <div className="stack">
          <Button
            block
            large
            onClick={() => {
              events.choice("did-it");
              setAsking(true);
            }}
          >
            <Icon name="check" />
            {en.guided.tryDid}
          </Button>
          <Button
            block
            variant="secondary"
            onClick={() => {
              planStore.saveActivity(lessonId, "later");
              events.choice("later");
              onNext();
            }}
          >
            {en.guided.tryLater}
          </Button>
        </div>
      )}
    </section>
  );
}

/** "How did it go?" Four fixed choices as buttons, and a way to skip. Shared with the check-in. */
export function HowItWent({
  headingRef,
  onPick,
  onSkip,
}: {
  headingRef?: HeadingRef;
  onPick: (how: How) => void;
  onSkip: () => void;
}) {
  return (
    <div className="stack how">
      <h3 ref={headingRef} tabIndex={-1}>
        {en.guided.howTitle}
      </h3>
      {howChoices.map((how) => (
        <Button
          key={how}
          block
          variant="secondary"
          onClick={() => {
            onPick(how);
          }}
        >
          {en.guided.how[how]}
        </Button>
      ))}
      <Button variant="secondary" onClick={onSkip}>
        {en.guided.howSkip}
      </Button>
    </div>
  );
}

/** The last screen. "Finish" marks the lesson done, even if the activity was saved for later. */
function FinishScreen({
  screen,
  lesson,
  next,
  headingRef,
  tone,
  onFinish,
}: {
  screen: Screen<"finish">;
  lesson: Lesson;
  next?: Lesson | undefined;
  headingRef: HeadingRef;
  tone: number;
  onFinish: () => void;
}) {
  const { done, activities } = usePlan();
  const isDone = done.includes(lesson.id);
  const [justDone, setJustDone] = useState(false);
  const doneNote = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    if (justDone) doneNote.current?.focus();
  }, [justDone]);
  const activity = activities[lesson.id];

  return (
    <section className="guided__screen stack">
      <h2 ref={headingRef} tabIndex={-1}>
        {en.guided.finishTitle}
      </h2>
      <Illustration scene={screen.picture ?? "guide"} tone={tone} />
      <p className="lead">{screen.text}</p>
      {activity ? (
        <p className="fine-print">
          {activity.status === "later" ? en.guided.savedLater : en.guided.savedDone}
        </p>
      ) : null}
      <div className="lesson-end stack">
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
        </div>
        {isDone ? null : (
          <Button
            block
            large
            onClick={() => {
              planStore.markDone(lesson.id);
              onFinish();
              setJustDone(true);
            }}
          >
            <Icon name="check" />
            {en.guided.finish}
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
    </section>
  );
}

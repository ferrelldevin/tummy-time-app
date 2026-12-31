import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Button } from "../components/Button";
import { Dots } from "../components/Dots";
import { Icon } from "../components/Icon";
import { Illustration } from "../components/Illustration";
import { Link } from "../components/Link";
import { Page } from "../components/Page";
import { Alert } from "../components/Alert";
import { timer } from "../log/timer";
import { fill } from "../plan/format";
import { TIMER_OPENS_AFTER, useTimerOpen } from "../plan/timer-lock";
import { wordListApproved } from "../content/word-list-signoffs";
import { en } from "../strings/en";

const t = en.babyCrying;
type Step = "breathe" | "try" | "how" | "good" | "stop";
const BREATHS = 3;
const HALF_MS = 4000;

/**
 * "Baby crying? Try this": a calm, one-step-at-a-time coach. The brief's core problem is that
 * caregivers get upset when a baby born early cries in tummy time, and stop. So it starts with
 * the caregiver (three slow breaths), then one idea, then says plainly that stopping is OK.
 * The ideas are DRAFTS until the care team checks them.
 *
 * It is also opened from a running timer (Block 13). The timer lives outside the screens
 * (src/log/timer.ts), so it keeps going here, and the coach offers the way back to it.
 */
export function BabyCrying() {
  const [step, setStep] = useState<Step>("breathe");
  const timing = useSyncExternalStore(timer.subscribe, timer.isRunning);
  // The coach itself never waits for a lesson. Only its last link changes: before the first
  // lesson the timer is closed (ADR 0024), so it offers that lesson instead of the timer.
  const timerOpen = useTimerOpen();
  const [picked, setPicked] = useState<number | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const first = useRef(true);

  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    heading.current?.focus();
  }, [step]);

  const number = step === "breathe" ? 1 : step === "try" ? 2 : 3;

  return (
    <Page title={t.title}>
      <p className="lead">{t.intro}</p>
      {/* The same step header as a guided lesson: the words, then the dots (hidden from screen
          readers, since the words say it). */}
      <div className="guided-progress">
        <p className="guided-progress__text">{fill(t.stepLabel, { n: number, total: 3 })}</p>
        <Dots done={number - 1} total={3} />
      </div>
      <div className="coach soft-card">
        {step === "breathe" ? (
          <Breathe
            headingRef={heading}
            onDone={() => {
              setStep("try");
            }}
          />
        ) : null}
        {step === "try" ? (
          <div className="stack">
            <h2 ref={heading} tabIndex={-1}>
              {t.tryTitle}
            </h2>
            <p>{t.tryBody}</p>
            <ul className="idea-list" role="list">
              {t.ideas.map((idea, i) => (
                <li key={i}>
                  <button
                    type="button"
                    className="idea"
                    onClick={() => {
                      setPicked(i);
                      setStep("how");
                    }}
                  >
                    <span className="idea__num" aria-hidden="true">
                      {i + 1}
                    </span>
                    <span className="idea__text">{idea}</span>
                    <Icon name="arrowRight" />
                  </button>
                </li>
              ))}
            </ul>
            {/* Until a clinician signs off the coach (ADR 0019), the ideas say they are drafts. */}
            {wordListApproved("baby-crying") ? null : <p className="fine-print">{t.ideasDraft}</p>}
          </div>
        ) : null}
        {step === "how" ? (
          <div className="stack">
            <h2 ref={heading} tabIndex={-1}>
              {t.howTitle}
            </h2>
            {picked !== null ? (
              <p className="picked-idea">
                <span className="idea__num" aria-hidden="true">
                  {picked + 1}
                </span>
                <span className="idea__text">{t.ideas[picked]}</span>
              </p>
            ) : null}
            <div className="button-row button-row--stack">
              <Button
                large
                onClick={() => {
                  setStep("good");
                }}
              >
                <Icon name="check" />
                {t.better}
              </Button>
              <Button
                large
                variant="secondary"
                onClick={() => {
                  setStep("stop");
                }}
              >
                {t.stillCrying}
              </Button>
            </div>
          </div>
        ) : null}
        {step === "good" ? (
          <div className="stack coach__end">
            <Illustration scene="mat" tone={2} />
            <h2 ref={heading} tabIndex={-1}>
              {t.goodTitle}
            </h2>
            <p>{t.goodBody}</p>
            {timerOpen ? (
              <Link to="/start-tummy-time" appearance="primary" block>
                {timing ? t.backToTimer : t.startTimer}
              </Link>
            ) : (
              <Link to={`/lessons/${TIMER_OPENS_AFTER}`} appearance="primary" block>
                {t.firstLesson}
              </Link>
            )}
          </div>
        ) : null}
        {step === "stop" ? (
          <div className="stack coach__end">
            <Illustration scene="calm" tone={1} />
            <h2 ref={heading} tabIndex={-1}>
              {t.stopTitle}
            </h2>
            <p>{t.stopBody}</p>
            <p className="praise">
              <Icon name="heart" />
              {t.stopCounts}
            </p>
            <Button
              variant="secondary"
              block
              onClick={() => {
                setPicked(null);
                setStep("try");
              }}
            >
              <Icon name="refresh" />
              {t.again}
            </Button>
          </div>
        ) : null}
      </div>
      {/* The end step has its own way back, so this one steps aside there. */}
      {timing && step !== "good" ? (
        <Link to="/start-tummy-time" appearance="secondary" block>
          <Icon name="clock" />
          {t.backToTimer}
        </Link>
      ) : null}
      {/* Like a lesson's, the draft notice goes once the coach is signed off (ADR 0019). */}
      {wordListApproved("baby-crying") ? null : <Alert kind="info">{en.draftLabel}</Alert>}
      <Link to="/when-to-call" appearance="secondary" block>
        <Icon name="phone" />
        {t.callLink}
      </Link>
      {/* No "Go to Home" link here: the bottom bar's Home does the same (Devin's review, Dec 31).
          To bring it back: <Link to="/">{t.backHome}</Link>, with backHome: "Go to Home" in
          en.babyCrying and its row in content/review-pack.ts. */}
    </Page>
  );
}

/** Breaths finished so far, for the dots: the one being taken is the dot after these. */
function breathsDone(half: number): number {
  if (half > BREATHS * 2) return BREATHS;
  return Math.max(0, Math.ceil(half / 2) - 1);
}

function Breathe({
  headingRef,
  onDone,
}: {
  headingRef: React.RefObject<HTMLHeadingElement | null>;
  onDone: () => void;
}) {
  // 0 = not started; then 1, 2, 3... counts half-breaths (in, out, in, out...).
  const [half, setHalf] = useState(0);
  const finished = half > BREATHS * 2;

  useEffect(() => {
    if (half === 0 || finished) return;
    const timer = window.setTimeout(() => {
      setHalf((h) => h + 1);
    }, HALF_MS);
    return () => {
      window.clearTimeout(timer);
    };
  }, [half, finished]);

  const breathingIn = half % 2 === 1;
  const label =
    half === 0
      ? t.breatheStart
      : finished
        ? t.breatheDone
        : breathingIn
          ? t.breatheIn
          : t.breatheOut;

  return (
    <div className="stack breathe">
      <h2 ref={headingRef} tabIndex={-1}>
        {t.breatheTitle}
      </h2>
      <p>{t.breatheBody}</p>
      {/* The breathing guide: a soft circle in a sage well that grows as you breathe in and
          shrinks as you breathe out (4 seconds each), with the words inside it. With reduced
          motion it stays still and its ring thickens on "in" instead (styles.css). The dots
          under it count the three breaths. All of it is hidden from screen readers: the status
          line below says the same thing in words. */}
      <div className="breathe__stage" aria-hidden="true">
        <div
          className={[
            "breathe__circle",
            half > 0 && !finished
              ? breathingIn
                ? "breathe__circle--in"
                : "breathe__circle--out"
              : "",
            finished ? "breathe__circle--done" : "",
          ]
            .filter(Boolean)
            .join(" ")}
        >
          {half === 0 ? <Icon name="wind" size={40} /> : null}
          {finished ? <Icon name="check" size={32} /> : null}
          {half === 0 ? null : <span className="breathe__word">{label}</span>}
        </div>
        <Dots done={breathsDone(half)} total={BREATHS} />
      </div>
      {/* The circle is hidden from screen readers, so its words are read from here as they
          change. Always on the page, so the first change is announced too. */}
      <p className="visually-hidden" role="status">
        {half === 0
          ? ""
          : finished
            ? t.breatheDone
            : `${breathingIn ? t.breatheCount.replace("{n}", String(Math.ceil(half / 2))) + " " : ""}${label}`}
      </p>
      {half === 0 ? (
        <Button
          large
          block
          onClick={() => {
            setHalf(1);
          }}
        >
          <Icon name="wind" />
          {t.breatheStart}
        </Button>
      ) : (
        <Button large block variant={finished ? "primary" : "secondary"} onClick={onDone}>
          {finished ? t.breatheDone : t.tryTitle}
          <Icon name="arrowRight" />
        </Button>
      )}
    </div>
  );
}

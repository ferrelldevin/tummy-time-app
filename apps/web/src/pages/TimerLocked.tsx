import { useState, type ReactNode } from "react";
import { Icon } from "../components/Icon";
import { Link } from "../components/Link";
import { Page } from "../components/Page";
import { TIMER_OPENS_AFTER, useTimerOpen } from "../plan/timer-lock";
import { en } from "../strings/en";

/**
 * The timer screen until the first lesson is done (ADR 0024): it says why the timer is closed and
 * gives one way on, to that lesson. Calm on purpose: nothing is wrong, it is the first step.
 * The h1 stays "Start tummy time", so the screen is the one the tab and the buttons promised.
 */
export function TimerLocked() {
  return (
    <Page title={en.startTummyTime.title}>
      <section className="soft-card soft-card--teal stack" aria-labelledby="timer-lock-title">
        <h2 id="timer-lock-title">{en.timerLock.heading}</h2>
        <p>{en.timerLock.body}</p>
        <Link to={`/lessons/${TIMER_OPENS_AFTER}`} appearance="primary" block>
          {en.timerLock.go}
          <Icon name="arrowRight" />
        </Link>
      </section>
    </Page>
  );
}

/**
 * Every way into the timer goes to /start-tummy-time (Home's tile and play button, the Timer tab,
 * the log's Start button, the crying coach's "Back to the timer"), so this one gate closes them
 * all. It sits outside the sign-in check: signed in or not, the timer waits for the same lesson.
 *
 * Once the timer has been shown here, it stays until the person leaves the screen. Lesson
 * progress can be cleared while a timer runs ("Start over on this phone", or signing out in
 * another tab). Without this, pressing Stop would swap the timer for the locked card in the same
 * moment: the time just timed, or the word that it could not be saved, would never be seen, and
 * focus would be lost with the button.
 */
export function TimerGate({ children }: { children: ReactNode }) {
  const open = useTimerOpen();
  const [shownOpen, setShownOpen] = useState(open);
  // Setting state while rendering is React's way to follow a value as it changes; it runs once.
  if (open && !shownOpen) setShownOpen(true);
  return open || shownOpen ? children : <TimerLocked />;
}

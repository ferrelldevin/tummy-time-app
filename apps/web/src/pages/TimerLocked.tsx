import type { ReactNode } from "react";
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
 * the log's Start button, the crying coach's "Start the timer"), so this one gate closes them all.
 * It sits outside the sign-in check: signed in or not, the timer waits for the same lesson.
 */
export function TimerGate({ children }: { children: ReactNode }) {
  return useTimerOpen() ? children : <TimerLocked />;
}

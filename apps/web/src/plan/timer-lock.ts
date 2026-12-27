import { useSyncExternalStore } from "react";
import { timer } from "../log/timer";
import { usePlan } from "./store";

/**
 * The timer opens after the first lesson (ADR 0024). The project lead decided this on the
 * client's suggestion: a family learns what tummy time is, and how to keep it safe, before they
 * time it.
 *
 * "Done" is the list of finished lessons the phone already keeps (plan/store.ts, `done`), the
 * same list that opens the lessons themselves (plan/path.ts). Nothing new is stored.
 */

/** The lesson that opens the timer: "What Is Tummy Time?" (code 1a). */
export const TIMER_OPENS_AFTER = "what-counts-as-tummy-time";

/** True once the lesson that opens the timer is marked done on this phone. */
export function timerIsOpen(done: readonly string[]): boolean {
  return done.includes(TIMER_OPENS_AFTER);
}

/**
 * True when the timer may be shown. A timer that is already running is never hidden: the time
 * someone is in the middle of must stay in reach, whatever the list of lessons says.
 */
export function useTimerOpen(): boolean {
  const { done } = usePlan();
  const { startedAtMs } = useSyncExternalStore(timer.subscribe, timer.get, timer.get);
  return timerIsOpen(done) || startedAtMs !== null;
}

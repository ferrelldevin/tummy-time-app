import { timer } from "../log/timer";
import { planStore } from "../plan/store";

/**
 * When the "Add TeleTummy to your home screen" card may come (InstallPrompt.tsx): only after the
 * person has done something during THIS visit, never on the first screen.
 *
 * Two things count: a lesson finished during this visit, or a tummy time timed (the timer ran,
 * then stopped) during this visit. What is already stored on the phone from earlier visits does
 * not count, so the card never shows up the moment the app opens.
 *
 * This file is in the app's first load, so it stays tiny: it only watches. Nothing is stored.
 * The card, its rules and its words load when the moment comes (InstallPromptWhenReady.tsx).
 *
 * Starts watching now and calls `onMoment` each time it happens. Answers a function that stops.
 */
export function watchForMoment(onMoment: () => void): () => void {
  const atStart = new Set(planStore.get().done);
  let timing = timer.isRunning();
  const stopPlan = planStore.subscribe(() => {
    if (planStore.get().done.some((id) => !atStart.has(id))) onMoment();
  });
  const stopTimer = timer.subscribe(() => {
    if (timing && !timer.isRunning()) onMoment();
    timing = timer.isRunning();
  });
  return () => {
    stopPlan();
    stopTimer();
  };
}

import { planStore } from "../plan/store";

/**
 * When the "Add TeleTummy to your home screen" card may come (InstallPrompt.tsx): once the first
 * lesson is done, on this visit or an earlier one (Devin, Dec 31). The card now sits in the page
 * under Your lessons and covers nothing, so it no longer has to wait for something done during
 * this visit, and a tummy time timed is no longer a trigger (the timer only opens after the first
 * lesson anyway, ADR 0024).
 *
 * This file is in the app's first load, so it stays tiny: it only watches. Nothing is stored.
 * The card, its rules and its words load when a lesson is done (InstallPromptWhenReady.tsx).
 *
 * Calls `onReady` now if a lesson is already done, else when the first one is. Answers a function
 * that stops watching.
 */
export function watchForFirstLesson(onReady: () => void): () => void {
  const check = () => {
    if (planStore.get().done.length > 0) onReady();
  };
  check();
  return planStore.subscribe(check);
}

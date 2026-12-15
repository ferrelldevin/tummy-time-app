/**
 * THE STALE-CONTENT RULE (threat model #17), the part that decides WHEN.
 *
 * Lessons and the "when to call" card are built into the app's files, so a phone shows new
 * wording only after it switches to the new version, and switching means reloading the page.
 * A phone must not keep old medical text longer than it has to, but a reload must never cost a
 * caregiver anything. So a waiting new version is applied by itself only at a safe moment
 * (the app starts, comes back to the front, or the person moves to another screen) and only
 * when this answers true.
 */

/**
 * Screens that walk the person through steps kept only in memory: the "Baby crying? Try this"
 * coach (its breathing and its step) and a lesson (which of its screens is open, answers to its
 * checks). A reload there would start them again from the first step, so an update waits until
 * the person has left. Matched on the screen's path, without its ?query or #part.
 */
const STEP_FLOWS = [/^\/baby-crying\/?$/, /^\/lessons\/[^/]+\/?$/];

/** True when `screen` (an app path such as "/lessons/3?step=try") is a step-by-step screen. */
export function isStepFlow(screen: string): boolean {
  const path = screen.split(/[?#]/)[0] ?? screen;
  return STEP_FLOWS.some((flow) => flow.test(path));
}

/** What is going on right now, read fresh each time an update could happen. */
export interface UpdateSafety {
  /** A tummy time is being timed. The timer lives in memory: a reload would lose it. */
  timerRunning: boolean;
  /** A change is being saved on this phone, or a send to the server is under way. */
  saving: boolean;
  /** Changes in the outbox that the server has not taken yet. */
  unsent: number;
  /** The outbox could be sent now: the phone is online and the server answered last time. */
  canSend: boolean;
  /**
   * The screen holds something the person entered and has not saved: text they typed, or an
   * answer they picked in a form that is still open (typed-text.ts).
   */
  typedText: boolean;
  /** The crying coach or a lesson is open, mid-way through its steps (isStepFlow). */
  inStepFlow: boolean;
}

/**
 * True when a waiting update may be applied (the page reloaded) without asking.
 *
 * - Never under a running timer.
 * - Never in the middle of a save or a send.
 * - Never over text someone typed.
 * - Never in the middle of the crying coach or a lesson: it would start again from step 1.
 * - Unsent changes are safe in IndexedDB across a reload. But if they could be sent right now,
 *   let them go first; if they cannot be sent anyway (offline, or the server is unreachable),
 *   waiting gains nothing.
 */
export function canUpdateNow(state: UpdateSafety): boolean {
  if (state.timerRunning) return false;
  if (state.saving) return false;
  if (state.typedText) return false;
  if (state.inStepFlow) return false;
  if (state.unsent > 0 && state.canSend) return false;
  return true;
}

/**
 * When the person presses "Update now", what still has to wait, or null for nothing. They asked,
 * so typed text, an open coach or lesson, and unsent changes (kept in IndexedDB) do not hold it
 * back. A running timer
 * always does, and a save under way finishes first.
 */
export function whatHoldsUpdate(state: UpdateSafety): "timer" | "saving" | null {
  if (state.timerRunning) return "timer";
  if (state.saving) return "saving";
  return null;
}

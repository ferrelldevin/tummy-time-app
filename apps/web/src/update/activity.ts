/**
 * DEMO BUILD ONLY. Counts what the person does: each tap, key press or typed character, and each
 * move to another screen (updates.ts calls noteActivity() for that). The demo's version check
 * (demo-version.ts) reads the count when the app comes to the front and again when the host has
 * answered; if it moved, the person has started using the app, so the check does not reload.
 *
 * Only a number in memory: nothing about what was tapped or typed is kept, and nothing is stored.
 */
const EVENTS = ["pointerdown", "keydown", "input"] as const;

let count = 0;
let listening = false;

function bump() {
  count += 1;
}

/** Starts counting. Call once, early. Safe to call again. */
export function watchActivity(doc: Document = document): void {
  if (listening) return;
  listening = true;
  for (const type of EVENTS) doc.addEventListener(type, bump, { capture: true, passive: true });
}

/** Something the page itself saw as use, such as opening another screen. */
export function noteActivity(): void {
  bump();
}

export function activityCount(): number {
  return count;
}

/** For tests: stop counting and start again from 0. */
export function resetActivity(doc: Document = document): void {
  for (const type of EVENTS) doc.removeEventListener(type, bump, { capture: true });
  count = 0;
  listening = false;
}

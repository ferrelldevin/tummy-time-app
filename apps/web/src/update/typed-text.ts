/**
 * Knows whether the screen holds something the person entered and has not saved, for the
 * update rule (can-update.ts): a reload would throw it away.
 *
 * - Typed text: a field counts once the person has typed in it, and stops counting when it is
 *   empty again or leaves the screen. A value the app filled in itself (for example today's date
 *   in Add a time) does not count.
 * - Picked answers: a choice the person picked (a radio button, a checkbox, a list) counts while
 *   its form is still on the screen, or, with no form, its group of choices. Getting started
 *   keeps every step's answers in one form until Finish, so an answer picked on step 1 still
 *   counts on step 3. Choices the app ticked itself (answers saved earlier) do not count.
 *
 * Nothing is stored: only references to elements on the page.
 */
type Field = HTMLInputElement | HTMLTextAreaElement;

const NOT_TEXT = new Set(["checkbox", "radio", "button", "submit", "reset", "hidden", "file"]);
const PICKS = new Set(["checkbox", "radio"]);
const typedIn = new Set<Field>();
/** For each choice the person picked: the part of the screen that holds it until it is saved. */
const pickedIn = new Set<Element>();
let listening = false;

function onChange(event: Event) {
  const target = event.target;
  const picked =
    target instanceof HTMLSelectElement ||
    (target instanceof HTMLInputElement && PICKS.has(target.type));
  if (!picked) return;
  pickedIn.add(target.closest("form") ?? target.closest("fieldset") ?? target);
}

function onInput(event: Event) {
  const target = event.target;
  if (target instanceof HTMLTextAreaElement) {
    typedIn.add(target);
  } else if (target instanceof HTMLInputElement && !NOT_TEXT.has(target.type)) {
    typedIn.add(target);
  }
}

/** Starts listening. Call once, early (main.tsx). Safe to call again. */
export function watchTypedText(doc: Document = document): void {
  if (listening) return;
  listening = true;
  doc.addEventListener("input", onInput, true);
  doc.addEventListener("change", onChange, true);
}

export function hasTypedText(): boolean {
  for (const field of typedIn) {
    if (!field.isConnected) {
      typedIn.delete(field);
    } else if (field.value !== "") {
      return true;
    }
  }
  return false;
}

/** A choice the person picked is still on the screen: its form (or group) has not gone. */
export function hasUnsavedPicks(): boolean {
  for (const holder of pickedIn) {
    if (holder.isConnected) return true;
    pickedIn.delete(holder);
  }
  return false;
}

/** For tests: forget every field and stop listening. */
export function resetTypedText(doc: Document = document): void {
  doc.removeEventListener("input", onInput, true);
  doc.removeEventListener("change", onChange, true);
  typedIn.clear();
  pickedIn.clear();
  listening = false;
}

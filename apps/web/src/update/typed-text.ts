/**
 * Knows whether the screen holds something the person entered and has not saved, for the
 * update rule (can-update.ts): a reload would throw it away.
 *
 * - Typed text: a field counts once the person has typed in it, and stops counting when it is
 *   empty again or leaves the screen. A value the app filled in itself (for example today's date
 *   in Add a time) does not count.
 * - Picked answers: a choice the person picked (a radio button, a checkbox, a list) counts only
 *   when it waits to be saved by a button: it sits in a form that has a send button (Getting
 *   started, Who is using the app). It counts while that form is still on the screen. Getting
 *   started keeps every step's answers in one form until Finish, so an answer picked on step 1
 *   still counts on step 3. Choices the app ticked itself (answers saved earlier) do not count.
 *   A choice outside such a form is not unsaved input: it acts at once (a lesson's quick check
 *   shows its result, a setting saves). Holding updates for it would hold them, in the real app
 *   too, for as long as that screen stays open, for nothing a reload could lose. (A lesson's
 *   place and answers are covered by its own rule instead: isStepFlow in can-update.ts.)
 *
 * Nothing is stored: only references to elements on the page.
 */
type Field = HTMLInputElement | HTMLTextAreaElement;

const NOT_TEXT = new Set(["checkbox", "radio", "button", "submit", "reset", "hidden", "file"]);
const PICKS = new Set(["checkbox", "radio"]);
const typedIn = new Set<Field>();
/** For each choice the person picked: the form that holds it until it is saved. */
const pickedIn = new Set<HTMLFormElement>();
/** A button that sends its form. A <button> with no type is one. */
const SENDS =
  'button:not([type]), button[type="submit"], input[type="submit"], input[type="image"]';
let listening = false;

function onChange(event: Event) {
  const target = event.target;
  const picked =
    target instanceof HTMLSelectElement ||
    (target instanceof HTMLInputElement && PICKS.has(target.type));
  if (!picked) return;
  const form = target.form;
  if (form !== null && form.querySelector(SENDS) !== null) pickedIn.add(form);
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

/** A choice the person picked waits in a form that is still on the screen. */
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

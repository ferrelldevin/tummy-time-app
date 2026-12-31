/**
 * Remembers whether the person last used a pointer (a finger, a mouse) or the keyboard, on
 * <html data-input="pointer|keyboard">, so styles.css can keep the focus ring for keyboard use.
 *
 * Why: Chromium decides :focus-visible from the last input, but WebKit (Safari on iPhone) does not
 * give a tapped button or link the focus. So when the app moves focus itself (a sheet opening, a
 * new screen's heading), WebKit sees no earlier focus and draws the ring after a plain tap: a blue
 * box around "Add a baby" or the first row of "Who is this for?" (Dec 31 WebKit walk). Any key
 * press brings the ring back at once, Tab with any modifier included: Safari on a Mac or an iPad
 * with a keyboard moves between buttons with Option+Tab by default. Only a Cmd or Ctrl shortcut,
 * or a modifier key pressed on its own, leaves it as it was.
 */
const MODIFIER_KEYS = new Set(["Alt", "AltGraph", "Meta", "Control", "Shift", "CapsLock", "Fn"]);

export function trackInputModality(root: HTMLElement = document.documentElement): () => void {
  const pointer = () => {
    root.dataset.input = "pointer";
  };
  const key = (event: KeyboardEvent) => {
    if (MODIFIER_KEYS.has(event.key)) return;
    if ((event.metaKey || event.ctrlKey) && event.key !== "Tab") return;
    root.dataset.input = "keyboard";
  };
  window.addEventListener("pointerdown", pointer, true);
  window.addEventListener("keydown", key, true);
  return () => {
    window.removeEventListener("pointerdown", pointer, true);
    window.removeEventListener("keydown", key, true);
  };
}

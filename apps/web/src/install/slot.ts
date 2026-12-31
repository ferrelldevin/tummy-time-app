/**
 * Where on Home the "Add TeleTummy to your home screen" card goes: an empty spot under Your
 * lessons, which Home marks with installSlot.set as its ref. The card's logic stays mounted in
 * App.tsx for the whole visit (so "at most once a visit" still holds after leaving Home) and draws
 * the card into this spot, in the page like any other card, so it never covers anything (Devin,
 * Dec 31: the floating card covered Start lesson). This file is in the first load, so it stays
 * tiny: it only holds the spot.
 */
let spot: HTMLElement | null = null;
const listeners = new Set<() => void>();

export const installSlot = {
  set: (node: HTMLElement | null): void => {
    if (spot === node) return;
    spot = node;
    for (const l of listeners) l();
  },
  /** Clears the spot only if it is still this node, so an old Home cannot wipe a new one's. */
  clear: (node: HTMLElement): void => {
    if (spot !== node) return;
    spot = null;
    for (const l of listeners) l();
  },
  get: (): HTMLElement | null => spot,
  subscribe: (listener: () => void): (() => void) => {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
};

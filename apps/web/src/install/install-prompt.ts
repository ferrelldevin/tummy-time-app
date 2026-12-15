/**
 * Chrome (on Android, and on computers) offers to install a web app with an event,
 * "beforeinstallprompt", that the page may keep and use later. Safari never sends it, which is
 * why the Add to your home screen page has written steps for iPhone.
 *
 * We keep the event, and stop Chrome's own small install bar, so the app decides when to offer:
 * the Add to your home screen page, and the one small card on Home (InstallPrompt.tsx), which
 * waits until the person has done something during this visit. Nothing is stored.
 *
 * This file is in the app's first load (main.tsx listens at start, because the event can come
 * before any screen asks), so it only listens and keeps the offer. What the screens use (the
 * hooks and the Install button's call) is in install-offer.ts, which loads with them.
 */

/** Chrome's event. Not in TypeScript's built-in types because it is not a web standard. */
export interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
  readonly userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

let offer: BeforeInstallPromptEvent | null = null;
/** The browser said the app was installed ("appinstalled") while this page was open. */
let installed = false;
const listeners = new Set<() => void>();

function set(next: BeforeInstallPromptEvent | null) {
  offer = next;
  for (const listener of listeners) listener();
}

function onOffer(event: Event) {
  event.preventDefault();
  set(event as BeforeInstallPromptEvent);
}

function onInstalled() {
  installed = true;
  set(null);
}

/** Called once from main.tsx. The event can come early, before any screen asks for it. */
export function listenForInstall(win: Window = window): void {
  win.addEventListener("beforeinstallprompt", onOffer);
  win.addEventListener("appinstalled", onInstalled);
}

/** For tests: forget the offer and stop listening. */
export function resetInstall(win: Window = window): void {
  win.removeEventListener("beforeinstallprompt", onOffer);
  win.removeEventListener("appinstalled", onInstalled);
  installed = false;
  set(null);
}

/** The kept offer, for install-offer.ts. */
export const installOffer = {
  subscribe: (listener: () => void): (() => void) => {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
  /** True while the browser has offered to install the app. */
  offered: (): boolean => offer !== null,
  /** True once the browser has said the app was installed while this page was open. */
  installed: (): boolean => installed,
  /** Hands over the offer and forgets it: the browser lets a page use it once. */
  take: (): BeforeInstallPromptEvent | null => {
    const current = offer;
    if (current !== null) set(null);
    return current;
  },
};

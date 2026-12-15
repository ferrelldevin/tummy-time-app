import { useSyncExternalStore } from "react";

/**
 * Chrome (on Android, and on computers) offers to install a web app with an event,
 * "beforeinstallprompt", that the page may keep and use later. Safari never sends it, which is
 * why the Add to your home screen page has written steps for iPhone.
 *
 * We keep the event, and stop Chrome's own small install bar, so the app decides when to offer:
 * the Add to your home screen page, and the one small card on Home (InstallPrompt.tsx), which
 * waits until the person has used the app a little. Nothing is stored.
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

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** True while the browser has offered to install the app. */
export function useCanInstall(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => offer !== null,
    () => false,
  );
}

/** True once the browser has said the app was installed while this page was open. */
export function useInstalledNow(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => installed,
    () => false,
  );
}

/**
 * Shows the browser's own install question and says what the person chose. The offer can be
 * used once. "unavailable": there was no offer to use (already used, or never sent).
 */
export async function install(): Promise<"accepted" | "dismissed" | "unavailable"> {
  const current = offer;
  if (current === null) return "unavailable";
  set(null);
  await current.prompt();
  const choice = await current.userChoice;
  return choice.outcome;
}

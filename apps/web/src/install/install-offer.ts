import { useSyncExternalStore } from "react";
import { installOffer } from "./install-prompt";

/**
 * What the screens use of the browser's install offer: the Add to your home screen page
 * (InstallGuide.tsx) and the card on Home (InstallPrompt.tsx). Kept apart from install-prompt.ts,
 * which is in the app's first load, so this loads only with those screens.
 */

/** True while the browser has offered to install the app. */
export function useCanInstall(): boolean {
  return useSyncExternalStore(installOffer.subscribe, installOffer.offered, () => false);
}

/** True once the browser has said the app was installed while this page was open. */
export function useInstalledNow(): boolean {
  return useSyncExternalStore(installOffer.subscribe, installOffer.installed, () => false);
}

/**
 * Shows the browser's own install question and says what the person chose. The offer can be
 * used once. "unavailable": there was no offer to use (already used, or never sent).
 */
export async function install(): Promise<"accepted" | "dismissed" | "unavailable"> {
  const current = installOffer.take();
  if (current === null) return "unavailable";
  await current.prompt();
  const choice = await current.userChoice;
  return choice.outcome;
}

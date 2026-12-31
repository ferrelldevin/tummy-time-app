/**
 * The rules for the "Add TeleTummy to your home screen" card on Home (InstallPrompt.tsx), kept
 * apart from the screen so each rule has its own unit test (rules.test.ts).
 *
 * Nothing here is stored. "Not now" lasts while this copy of the app is open in memory.
 * Remembering "Not now" across visits needs a new localStorage key, and a stored key must first
 * be in docs/data-map.md with Devin's OK (CLAUDE.md). Until then the card may come back on a
 * later visit, but only after the person does something during that visit (install/moment.ts).
 */

/** Which steps to show. Also which tab the Add to your home screen page opens on. */
export type Platform = "iphone" | "android" | "computer";

/** The parts of `navigator` the rules read. A plain object in tests. */
export interface NavigatorLike {
  userAgent: string;
  maxTouchPoints?: number;
  /** Safari on iPhone and iPad only: true when opened from the home screen. */
  standalone?: boolean;
}

/**
 * iPhone, iPad or iPod. An iPad on iPadOS 13 or later says it is a Mac, so a "Mac" that takes
 * more than one finger at a time is an iPad.
 */
export function isIos(nav: NavigatorLike): boolean {
  if (/iPhone|iPad|iPod/.test(nav.userAgent)) return true;
  return nav.userAgent.includes("Macintosh") && (nav.maxTouchPoints ?? 0) > 1;
}

export function platformOf(nav: NavigatorLike): Platform {
  if (isIos(nav)) return "iphone";
  if (nav.userAgent.includes("Android")) return "android";
  return "computer";
}

/**
 * Another app's built-in browser on an iPhone or iPad (a text, mail or social app). It has no
 * Add to Home Screen, so the person must open the page in Safari first.
 *
 * Most leave "Safari" out of the user agent. The Google app keeps "Safari/" but adds "GSA/", and
 * its Share menu has no Add to Home Screen either, so it counts as one. Safari shown inside an
 * app (SFSafariViewController) looks the same as Safari to a page, so it cannot be told apart;
 * the steps page has a line for it.
 */
export function isIosInApp(nav: NavigatorLike): boolean {
  if (!isIos(nav)) return false;
  return !nav.userAgent.includes("Safari/") || /\bGSA\//.test(nav.userAgent);
}

/**
 * On an iPhone or iPad, a page can only be added by hand from the Share menu. That works in
 * Safari, and in other browsers since iOS 16.4 (Chrome for iOS, "CriOS", added it to its Share
 * menu in 2023), but not inside another app's built-in browser (isIosInApp), which gets the
 * "open in Safari" card instead.
 */
export function canAddByHandOnIos(nav: NavigatorLike): boolean {
  return isIos(nav) && !isIosInApp(nav);
}

/** The parts of `window` the rules read. */
export interface WindowLike {
  navigator: NavigatorLike;
  matchMedia?: (query: string) => { matches: boolean };
}

/** Opened from the home screen (or as an app on a computer): the app is already installed. */
export function isStandalone(win: WindowLike): boolean {
  if (win.navigator.standalone === true) return true;
  if (typeof win.matchMedia !== "function") return false;
  return win.matchMedia("(display-mode: standalone)").matches;
}

export type PromptKind = "install" | "iphone" | "openInSafari" | null;

export interface PromptFacts {
  /** The person is on Home. The card shows nowhere else. */
  onHome: boolean;
  /** Opened from the home screen already. */
  standalone: boolean;
  /** The browser said "appinstalled" while this page was open. */
  installedNow: boolean;
  /** The person chose "Not now", closed the card, or pressed Escape on it, this visit. */
  dismissed: boolean;
  /** The first lesson is done (install/moment.ts). InstallPrompt only loads once it is. */
  didSomething: boolean;
  /** The browser offered to install ("beforeinstallprompt" was kept). */
  canInstall: boolean;
  /** An iPhone or iPad browser that can add the page by hand. */
  iosByHand: boolean;
  /** Another app's built-in browser on an iPhone or iPad. */
  iosInApp: boolean;
}

/**
 * Which card to show on Home, or none. The browser's own offer wins over the iPhone steps; a
 * browser that does neither (Firefox on a computer, or Chrome before it offers) shows nothing,
 * and the Add to your home screen page still has the steps.
 */
export function promptKind(f: PromptFacts): PromptKind {
  if (!f.onHome || f.standalone || f.installedNow || f.dismissed || !f.didSomething) return null;
  if (f.canInstall) return "install";
  if (f.iosByHand) return "iphone";
  if (f.iosInApp) return "openInSafari";
  return null;
}

// While this copy of the app is open (memory only, never stored).
let dismissed = false;
const listeners = new Set<() => void>();

export const promptMemory = {
  subscribe: (listener: () => void): (() => void) => {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
  dismissed: (): boolean => dismissed,
  dismiss: (): void => {
    if (dismissed) return;
    dismissed = true;
    for (const l of listeners) l();
  },
  /** Tests only. */
  reset: (): void => {
    dismissed = false;
    for (const l of listeners) l();
  },
};

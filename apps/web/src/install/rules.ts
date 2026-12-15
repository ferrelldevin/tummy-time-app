/**
 * The rules for the "Add TeleTummy to your home screen" card on Home (InstallPrompt.tsx), kept
 * apart from the screen so each rule has its own unit test (rules.test.ts).
 *
 * Nothing here is stored. "Not now" and "used the timer" last while this copy of the app is open
 * in memory. Remembering "Not now" across visits needs a new localStorage key, and a stored key
 * must first be in docs/data-map.md with Devin's OK (CLAUDE.md). Until then the card may come
 * back the next time the app is opened fresh, once the person has used the app a little.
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
 * On an iPhone or iPad, a page can only be added by hand from the Share menu. That works in
 * Safari, and in other browsers since iOS 16.4, but not inside another app's built-in browser
 * (a text or social app). Those leave "Safari" out of the user agent, so they get no card.
 */
export function canAddByHandOnIos(nav: NavigatorLike): boolean {
  return isIos(nav) && nav.userAgent.includes("Safari/");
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

export type PromptKind = "install" | "iphone" | null;

export interface PromptFacts {
  /** The person is on Home. The card shows nowhere else. */
  onHome: boolean;
  /** Opened from the home screen already. */
  standalone: boolean;
  /** The browser said "appinstalled" while this page was open. */
  installedNow: boolean;
  /** The person chose "Not now" (or closed the card) while the app was open. */
  dismissed: boolean;
  /** The person has used the app a little. See `hasUsedTheApp`. */
  used: boolean;
  /** The browser offered to install ("beforeinstallprompt" was kept). */
  canInstall: boolean;
  /** An iPhone or iPad browser that can add the page by hand. */
  iosByHand: boolean;
}

/**
 * Which card to show on Home, or none. The browser's own offer wins over the iPhone steps; a
 * browser that does neither (Firefox on a computer, or Chrome before it offers) shows nothing,
 * and the Add to your home screen page still has the steps.
 */
export function promptKind(f: PromptFacts): PromptKind {
  if (!f.onHome || f.standalone || f.installedNow || f.dismissed || !f.used) return null;
  if (f.canInstall) return "install";
  if (f.iosByHand) return "iphone";
  return null;
}

/** What the rules know about the plan stored on this phone (plan/store.ts, already in the map). */
export interface PlanFacts {
  answeredGettingStarted: boolean;
  lessonsDone: number;
}

/**
 * "Has used the app a little": answered Getting started, finished a lesson, or opened the tummy
 * time timer while the app was open. Never on the very first screen of a first visit.
 */
export function hasUsedTheApp(plan: PlanFacts, openedTimer: boolean): boolean {
  return plan.answeredGettingStarted || plan.lessonsDone > 0 || openedTimer;
}

// While this copy of the app is open (memory only, never stored).
let dismissed = false;
let openedTimer = false;
const listeners = new Set<() => void>();

function changed() {
  for (const l of listeners) l();
}

export const promptMemory = {
  subscribe: (listener: () => void): (() => void) => {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
  dismissed: (): boolean => dismissed,
  openedTimer: (): boolean => openedTimer,
  dismiss: (): void => {
    if (dismissed) return;
    dismissed = true;
    changed();
  },
  sawTimer: (): void => {
    if (openedTimer) return;
    openedTimer = true;
    changed();
  },
  /** Tests only. */
  reset: (): void => {
    dismissed = false;
    openedTimer = false;
    changed();
  },
};

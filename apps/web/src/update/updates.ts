import { useSyncExternalStore } from "react";
import { syncActivity } from "../log/local-data";
import { timer } from "../log/timer";
import { activityCount, noteActivity, watchActivity } from "./activity";
import { isStepFlow, type UpdateSafety } from "./can-update";
import { watchTaps } from "./tap";
import { hasTypedText, hasUnsavedPicks, watchTypedText } from "./typed-text";
import { createUpdater, type Updater, type UpdateView } from "./updater";
import {
  createDemoVersionCheck,
  type DemoVersionCheck,
  buildOf,
  fetchLatestBuild,
} from "./demo-version";
import { loadNoted, rememberScreen, saveNoted, sessionStore, takeScreen } from "./demo-session";

/** The one updater for this page, or null where there is no service worker (unit tests too). */
let updater: Updater | null = null;
/** The router's navigate, set by AppShell: makes a held tap's move when its link is gone. */
let routerMove: ((target: string) => void) | null = null;
/** Stops hearing taps (tap.ts). */
let stopTaps: (() => void) | null = null;
/** Demo build only: the version check that stands in for the updater (demo-version.ts). */
let demoCheck: DemoVersionCheck | null = null;
/** Demo build only: the screen on show (MemoryRouter keeps it out of the address bar). */
let demoScreen: string | null = null;

const NONE: UpdateView = { ready: false, heldByTimer: false, updating: false };
const noSubscribe = () => () => undefined;

/**
 * Everything canUpdateNow() needs to know, read fresh each time it is asked. Given a screen (a
 * tapped link's target, before the move), the step-by-step rule is answered for that screen.
 */
export function safetyNow(screen?: string): UpdateSafety {
  const sync = syncActivity();
  return {
    timerRunning: timer.isRunning(),
    saving: sync?.busy ?? false,
    unsent: sync?.pending ?? 0,
    canSend: navigator.onLine && sync?.status !== "unreachable",
    typedText: hasTypedText() || hasUnsavedPicks(),
    inStepFlow: isStepFlow(screen ?? screenOnShow()),
  };
}

/**
 * The app path on show. The demo keeps screens in memory (MemoryRouter), so DemoScreenWatch
 * reports them; the real app's screens are in the address bar, from the site root.
 */
function screenOnShow(): string {
  return demoScreen ?? window.location.pathname;
}

/** Called once from main.tsx. Registers the worker after the page has loaded. */
export function startUpdates(): void {
  watchTypedText();
  if (updater !== null || !("serviceWorker" in navigator)) return;
  const created = createUpdater({
    container: navigator.serviceWorker,
    safety: safetyNow,
    reload: () => {
      window.location.reload();
    },
    isOnline: () => navigator.onLine,
    win: window,
    doc: document,
  });
  updater = created;
  // A tapped in-app link asks for the switch before the address changes (ADR 0025).
  stopTaps = watchTaps(document, () => window.location, created.tapped, moveWithRouter);
  // After load, so the worker's first download does not slow the first screen.
  const begin = () => void created.start();
  if (document.readyState === "complete") begin();
  else window.addEventListener("load", begin, { once: true });
}

/**
 * Called once from main.tsx in the demo build instead of startUpdates(): the demo has no service
 * worker, so this looks for a newer published demo when it starts and comes back to the front.
 * Where the browser blocks sessionStorage it does not start at all, because without it nothing
 * could stop a reload loop (demo-version.ts).
 */
export function startDemoUpdates(): void {
  watchTypedText();
  watchActivity();
  if (demoCheck !== null) return;
  const store = sessionStore();
  if (store === null) return;
  const pageUrl = window.location.href.split("#")[0] ?? window.location.href;
  const created = createDemoVersionCheck({
    current: () => buildOf(document, document.baseURI),
    latest: () => fetchLatestBuild(pageUrl),
    safety: safetyNow,
    activity: activityCount,
    beforeReload: () => {
      if (demoScreen !== null) rememberScreen(store, demoScreen, Date.now());
    },
    reload: () => {
      window.location.reload();
    },
    isOnline: () => navigator.onLine,
    now: () => Date.now(),
    loadNoted: () => loadNoted(store, Date.now()),
    saveNoted: (noted) => {
      saveNoted(store, noted);
    },
    doc: document,
    win: window,
  });
  demoCheck = created;
  const begin = () => void created.start();
  if (document.readyState === "complete") begin();
  else window.addEventListener("load", begin, { once: true });
}

/**
 * Demo build only: DemoScreenWatch reports each screen shown. A move to another screen counts as
 * use (activity.ts), so a version check that was out when it happened does not reload after it.
 */
export function demoScreenShown(path: string): void {
  if (demoScreen !== null && demoScreen !== path) noteActivity();
  demoScreen = path;
}

/**
 * Demo build only, for MemoryRouter's initialEntries in main.tsx: the screen the person was on
 * when the version check reloaded the page, once, right after that reload. Otherwise Home, as
 * before.
 */
export function demoStartEntries(): string[] {
  const store = sessionStore();
  const path = store === null ? null : takeScreen(store, Date.now());
  return [path ?? "/"];
}

/** For tests: put a stand-in updater in place (or none). */
export function setUpdater(next: Updater | null): void {
  stopTaps?.();
  stopTaps = null;
  updater = next;
}

/** AppShell gives the router's navigate here (null when it goes away). See tap.ts. */
export function setRouterMove(next: ((target: string) => void) | null): void {
  routerMove = next;
}

/**
 * A held tap's move when its link is gone: with the router AppShell gave. Answers whether there
 * was one to make it (none once AppShell is gone).
 */
export function moveWithRouter(target: string): boolean {
  if (routerMove === null) return false;
  routerMove(target);
  return true;
}

export function useUpdateView(): UpdateView {
  const current = updater;
  return useSyncExternalStore(current ? current.subscribe : noSubscribe, () =>
    current ? current.getView() : NONE,
  );
}

export function updateNow(): void {
  updater?.updateNow();
}

/**
 * A safe moment for the real app's updater. Not for the demo's check: it fires after the move,
 * so a reload then would undo the tap that caused it (demo-version.ts).
 */
export function screenChanged(): void {
  updater?.screenChanged();
}

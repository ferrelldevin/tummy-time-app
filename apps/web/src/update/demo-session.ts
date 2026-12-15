import { freshNoted, type Noted } from "./demo-version";

/**
 * DEMO BUILD ONLY. What the demo's version check (demo-version.ts) keeps across its own reload,
 * in sessionStorage under one key (docs/data-map.md, "On the phone"). sessionStorage lasts while
 * the tab or home screen app stays open and is gone when it is closed. Nothing here is about a
 * person: build file names, times, and the address of a screen in the app.
 *
 * - `noted`: builds this page ran or reloaded toward, with when (kept 10 minutes), so the check
 *   never reloads in a loop.
 * - `screen`: the screen the person was on, written right before the check's reload and read
 *   back, once, by the next start, so the reload does not send them to Home.
 */
export const DEMO_UPDATE_KEY = "tummy-demo-update";
/** A screen kept longer than this was not from the reload that just happened: ignore it. */
export const SCREEN_KEEP_MS = 60 * 1000;
const MAX_PATH = 300;

/** As read back: checked field by field before use, since anything could be in storage. */
interface Saved {
  noted?: unknown;
  screen?: unknown;
}

/** The session store, or null where the browser blocks it (some private modes, sandboxed frames). */
export function sessionStore(): Storage | null {
  try {
    // Reading is enough to find a blocked store, and writes nothing that the data map doesn't
    // list; a full store makes write() fail quietly instead.
    const store = window.sessionStorage;
    store.getItem(DEMO_UPDATE_KEY);
    return store;
  } catch {
    return null;
  }
}

function read(store: Storage): Saved {
  try {
    const value: unknown = JSON.parse(store.getItem(DEMO_UPDATE_KEY) ?? "{}");
    return typeof value === "object" && value !== null ? value : {};
  } catch {
    return {};
  }
}

function write(store: Storage, saved: Saved) {
  try {
    store.setItem(DEMO_UPDATE_KEY, JSON.stringify(saved));
  } catch {
    // Storage full or blocked: the check simply has less to go on.
  }
}

function isNoted(value: unknown): value is Noted {
  return (
    typeof value === "object" &&
    value !== null &&
    Object.values(value).every((at) => typeof at === "number")
  );
}

export function loadNoted(store: Storage, now: number): Noted {
  const { noted } = read(store);
  return isNoted(noted) ? freshNoted(noted, now) : {};
}

export function saveNoted(store: Storage, noted: Noted): void {
  write(store, { ...read(store), noted });
}

/** An app screen address: starts with one "/", short, no other site. */
export function isScreenPath(path: unknown): path is string {
  return (
    typeof path === "string" &&
    path.startsWith("/") &&
    !path.startsWith("//") &&
    !path.includes("\\") &&
    path.length <= MAX_PATH
  );
}

export function rememberScreen(store: Storage, path: string, now: number): void {
  if (!isScreenPath(path)) return;
  write(store, { ...read(store), screen: { path, at: now } });
}

/** The screen kept by the check's reload, if it just happened. Read once: it is removed. */
export function takeScreen(store: Storage, now: number): string | null {
  const saved = read(store);
  if (!("screen" in saved)) return null;
  const { screen, ...rest } = saved;
  write(store, rest);
  if (typeof screen !== "object" || screen === null) return null;
  const { path, at } = screen as { path?: unknown; at?: unknown };
  if (!isScreenPath(path) || typeof at !== "number") return null;
  const age = now - at;
  return age >= 0 && age <= SCREEN_KEEP_MS ? path : null;
}

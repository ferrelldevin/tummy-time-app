import { canUpdateNow, type UpdateSafety } from "./can-update";

/**
 * DEMO BUILD ONLY. The demo has no service worker (vite.config.ts), so nothing else in it ever
 * looks for a newer version. A phone that added the demo to its home screen keeps the open page
 * in memory, and opening the app often just brings that page back (iPhone home screen apps
 * nearly always). Without this, a newly published demo shows only once the phone has thrown the
 * page away, which can take days.
 *
 * So: when the demo starts and each time it comes back to the front, it asks the host for the
 * page again (bypassing the phone's cache) and compares the page's main script file name. Vite
 * puts a hash of the code in that name, so a different name means a different build. Then it
 * reloads, at the same safe moments as the real app's updater and only when canUpdateNow()
 * says nothing would be lost: never under a running timer, never over typed text.
 */

/** The page's main script, as Vite names it: assets/index-<hash>.js. */
const ENTRY = /(?:^|\/)assets\/index-[\w-]+\.js$/;

/** The main script's file name among a page's script addresses, or null if it has none. */
export function entryScript(sources: readonly (string | null)[]): string | null {
  for (const src of sources) {
    if (src !== null && ENTRY.test(src)) return src;
  }
  return null;
}

/** The main script named in a page's HTML text, or null. */
export function entryScriptInHtml(html: string): string | null {
  const page = new DOMParser().parseFromString(html, "text/html");
  return entryScript(Array.from(page.scripts, (s) => s.getAttribute("src")));
}

export interface DemoVersionDeps {
  /** The main script this page is running, or null if it cannot tell. */
  current: () => string | null;
  /** The main script of the page the host serves now, or null (offline, error, another page). */
  latest: () => Promise<string | null>;
  safety: () => UpdateSafety;
  reload: () => void;
  isOnline: () => boolean;
  doc: Pick<Document, "visibilityState" | "addEventListener" | "removeEventListener">;
}

export interface DemoVersionCheck {
  start: () => Promise<void>;
  stop: () => void;
  /** The person moved to another screen: a safe moment. */
  screenChanged: () => void;
}

export function createDemoVersionCheck(deps: DemoVersionDeps): DemoVersionCheck {
  /** The host has a newer build than this page. */
  let newer = false;
  let reloading = false;
  let stopped = false;

  function atSafeMoment() {
    if (!newer || reloading || stopped) return;
    if (!canUpdateNow(deps.safety())) return;
    reloading = true;
    deps.reload();
  }

  async function check() {
    if (stopped || newer || !deps.isOnline()) return;
    const mine = deps.current();
    if (mine === null) return;
    let theirs: string | null;
    try {
      theirs = await deps.latest();
    } catch {
      // Offline after all, or the host is down. The next return to the front tries again.
      return;
    }
    if (theirs !== null && theirs !== mine) newer = true;
  }

  async function onVisibility() {
    if (deps.doc.visibilityState !== "visible") return;
    await check();
    atSafeMoment();
  }

  function listener() {
    void onVisibility();
  }

  return {
    start: async () => {
      deps.doc.addEventListener("visibilitychange", listener);
      // A fresh start is a safe moment too: the phone may have opened an old copy from its cache.
      await check();
      atSafeMoment();
    },
    stop: () => {
      stopped = true;
      deps.doc.removeEventListener("visibilitychange", listener);
    },
    screenChanged: atSafeMoment,
  };
}

/** Asks the host for this page again, past the phone's own cache, and reads its main script. */
export async function fetchLatestEntry(pageUrl: string): Promise<string | null> {
  const response = await fetch(pageUrl, { cache: "no-cache", credentials: "same-origin" });
  if (!response.ok) return null;
  return entryScriptInHtml(await response.text());
}

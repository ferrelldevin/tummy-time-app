import { canUpdateNow, type UpdateSafety } from "./can-update";

/**
 * DEMO BUILD ONLY. The demo has no service worker (vite.config.ts), so nothing else in it ever
 * looks for a newer version. A phone that added the demo to its home screen keeps the open page
 * in memory, and opening the app often just brings that page back (iPhone home screen apps
 * nearly always). Without this, a newly published demo shows only once the phone has thrown the
 * page away, which can take days.
 *
 * So: when the demo starts and each time it comes back to the front, it asks the host for the
 * page again (past the phone's own cache; the host's CDN may still answer from its copy) and
 * compares builds: every file under assets/ that the page names (scripts, preloads, styles),
 * plus the build label in <meta name="tummy-build"> when both pages have one. Vite puts a hash
 * of each file's contents in its name, so a change to the code, or only to the styles, gives a
 * different list.
 *
 * Then it reloads, only when the app starts or comes back to the front (never on a screen
 * change, which would undo the tap that caused it) and only when canUpdateNow() says nothing
 * would be lost: never under a running timer, never over typed text or picked answers.
 * updates.ts keeps the screen the person was on across that reload.
 *
 * Never a loop: the host's CDN can answer the check with one copy and the page load with
 * another. Each build the check reloads toward, and each build this page runs, is noted for this
 * browser session (sessionStorage, see docs/data-map.md). The check does not reload toward a
 * noted build again for BACK_OFF_MS, which is how long GitHub Pages lets a copy be reused, so by
 * then the copies agree. At most one reload per build per 10 minutes.
 */

/** GitHub Pages sends Cache-Control: max-age=600. After that every copy has been refreshed. */
export const BACK_OFF_MS = 600 * 1000;
/** How many builds the back-off record keeps; older ones fall off. */
export const MAX_NOTED = 8;

/** The page's main script, as Vite names it: assets/index-<hash>.js. */
const ENTRY = /(?:^|\/)assets\/index-[\w-]+\.js$/;
/** A built file: anything directly under an assets/ folder. */
const ASSET = /\/assets\/[^/]+$/;

/** The main script's file name among a page's script addresses, or null if it has none. */
export function entryScript(sources: readonly (string | null)[]): string | null {
  for (const src of sources) {
    if (src !== null && ENTRY.test(src)) return src;
  }
  return null;
}

/** What tells one build of the page from another. */
export interface Build {
  /** <meta name="tummy-build">, or null when the page has none. */
  label: string | null;
  /** Every assets/ file the page names, as paths from the site root, sorted, no repeats. */
  assets: string[];
}

/**
 * The build a page describes, or null when it is not the app (it names no main script).
 * `base` is the page's address, so "./assets/x.js" and "/demo/assets/x.js" compare equal.
 */
export function buildOf(page: ParentNode, base: string): Build | null {
  const paths: string[] = [];
  for (const el of page.querySelectorAll("script[src], link[href]")) {
    const raw = el.getAttribute(el.localName === "script" ? "src" : "href");
    if (raw === null) continue;
    let path: string;
    try {
      path = new URL(raw, base).pathname;
    } catch {
      continue;
    }
    if (ASSET.test(path)) paths.push(path);
  }
  if (entryScript(paths) === null) return null;
  const label = page.querySelector('meta[name="tummy-build"]')?.getAttribute("content")?.trim();
  return {
    label: label === undefined || label === "" ? null : label,
    assets: [...new Set(paths)].sort(),
  };
}

/** The build named in a page's HTML text, or null. */
export function buildInHtml(html: string, base: string): Build | null {
  return buildOf(new DOMParser().parseFromString(html, "text/html"), base);
}

/**
 * True when the running page is the build the host serves.
 *
 * The running page's list can be longer than its HTML's: as the person opens screens, Vite adds
 * preload and style links for the code those screens need. So the test is that every file the
 * host's page names is already on this page, not that the two lists are equal.
 */
export function sameBuild(running: Build, host: Build): boolean {
  if (running.label !== null && host.label !== null && running.label !== host.label) return false;
  const mine = new Set(running.assets);
  return host.assets.every((path) => mine.has(path));
}

/** A stable name for a build, for the back-off record. */
export function buildKey(build: Build): string {
  return `${build.label ?? ""}|${build.assets.join(",")}`;
}

/** When each build was last run or reloaded toward, by buildKey(), in ms since 1970. */
export type Noted = Record<string, number>;

export interface DemoVersionDeps {
  /** The build this page is running, or null if it cannot tell. */
  current: () => Build | null;
  /** The build the host serves now, or null (offline, error, another page). */
  latest: () => Promise<Build | null>;
  safety: () => UpdateSafety;
  /** Called right before reload(), to keep the screen the person is on. */
  beforeReload: () => void;
  reload: () => void;
  isOnline: () => boolean;
  now: () => number;
  /** The back-off record, kept for this browser session. */
  loadNoted: () => Noted;
  saveNoted: (noted: Noted) => void;
  /** "visibilitychange": the app came back to the front. */
  doc: Pick<Document, "visibilityState" | "addEventListener" | "removeEventListener">;
  /** "pageshow" with persisted: Safari brought the page back from its back/forward cache. */
  win: Pick<Window, "addEventListener" | "removeEventListener">;
}

export interface DemoVersionCheck {
  start: () => Promise<void>;
  stop: () => void;
}

/** The newest MAX_NOTED entries that are still within BACK_OFF_MS. */
export function freshNoted(noted: Noted, now: number): Noted {
  const fresh = Object.entries(noted)
    .filter(([, at]) => typeof at === "number" && now - at >= 0 && now - at < BACK_OFF_MS)
    .sort((a, b) => b[1] - a[1])
    .slice(0, MAX_NOTED);
  return Object.fromEntries(fresh);
}

export function createDemoVersionCheck(deps: DemoVersionDeps): DemoVersionCheck {
  /** The host's build, when it differs from this page's and a reload toward it is allowed. */
  let target: Build | null = null;
  let reloading = false;
  let stopped = false;
  let checking: Promise<void> | null = null;

  function note(key: string) {
    const now = deps.now();
    const noted = freshNoted(deps.loadNoted(), now);
    noted[key] = now;
    deps.saveNoted(freshNoted(noted, now));
  }

  function recentlyNoted(key: string): boolean {
    return key in freshNoted(deps.loadNoted(), deps.now());
  }

  async function runCheck() {
    if (stopped || !deps.isOnline()) return;
    const mine = deps.current();
    if (mine === null) return;
    let theirs: Build | null;
    try {
      theirs = await deps.latest();
    } catch {
      // Offline after all, or the host is down. The next return to the front tries again.
      return;
    }
    if (theirs === null) return;
    const key = buildKey(theirs);
    if (sameBuild(mine, theirs)) {
      // Up to date. Noted, so another copy of the host answering with an older build soon after
      // cannot pull this page back to it.
      target = null;
      note(key);
      return;
    }
    // Already reloaded toward this build (or ran it) a short while ago, and this page is still
    // not it: the host's copies disagree. Wait until they have had time to agree.
    target = recentlyNoted(key) ? null : theirs;
  }

  function check(): Promise<void> {
    // One at a time: a quick hide and show must not start two fetches and two reloads.
    checking ??= runCheck().finally(() => {
      checking = null;
    });
    return checking;
  }

  function reloadIfSafe() {
    if (target === null || reloading || stopped) return;
    if (!canUpdateNow(deps.safety())) return;
    reloading = true;
    note(buildKey(target));
    deps.beforeReload();
    deps.reload();
  }

  async function atSafeMoment() {
    await check();
    reloadIfSafe();
  }

  function onVisibility() {
    if (deps.doc.visibilityState !== "visible") return;
    void atSafeMoment();
  }

  function onPageShow(event: Event) {
    // Safari can bring a page back from its back/forward cache with pageshow alone.
    if ((event as PageTransitionEvent).persisted) void atSafeMoment();
  }

  return {
    // A fresh start is a safe moment too: the phone may have opened an old copy from its cache.
    start: async () => {
      deps.doc.addEventListener("visibilitychange", onVisibility);
      deps.win.addEventListener("pageshow", onPageShow);
      await atSafeMoment();
    },
    stop: () => {
      stopped = true;
      deps.doc.removeEventListener("visibilitychange", onVisibility);
      deps.win.removeEventListener("pageshow", onPageShow);
    },
  };
}

/** Asks the host for this page again, past the phone's own cache, and reads its build. */
export async function fetchLatestBuild(pageUrl: string): Promise<Build | null> {
  const response = await fetch(pageUrl, { cache: "no-cache", credentials: "same-origin" });
  if (!response.ok) return null;
  return buildInHtml(await response.text(), response.url || pageUrl);
}

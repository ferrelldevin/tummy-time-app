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
 * would be lost: never under a running timer, never over typed text or picked answers, never in
 * the middle of the crying coach or a lesson. updates.ts keeps the screen the person was on
 * across that reload.
 *
 * Never mid-use: the check waits at most CHECK_TIMEOUT_MS for the host, and it reloads only if
 * nothing was tapped, typed or opened since the app started or came back to the front
 * (activity.ts). A slow answer that arrives after the person has started doing something is
 * kept for the next return to the front instead.
 *
 * Never a loop, never back to an older build: the host's CDN can answer the check with one copy
 * and the page load with another. Every build this page runs (noted at each check, before the
 * host is asked) and every build the check reloads toward is noted for this browser session
 * (sessionStorage, see docs/data-map.md). The check does not reload toward a build that matches
 * a noted one for BACK_OFF_MS, which is how long GitHub Pages lets a copy be reused, so by then
 * the copies agree. So a page that went from A to B cannot be pulled back to A by a copy that
 * has not caught up, even when it first opened on A from the phone's cache.
 */

/** GitHub Pages sends Cache-Control: max-age=600. After that every copy has been refreshed. */
export const BACK_OFF_MS = 600 * 1000;
/** How many builds the back-off record keeps; older ones fall off. */
export const MAX_NOTED = 8;
/**
 * How long the check waits for the host's page. On a slow connection an answer could otherwise
 * arrive long after the app came back, in the middle of whatever the person started doing.
 */
export const CHECK_TIMEOUT_MS = 5000;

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

/**
 * The build a back-off record name stands for (buildKey() read back), or null if it is not one.
 * Asset paths never hold "|" (a URL path would write it as %7C), so the last "|" ends the label.
 */
export function buildFromKey(key: string): Build | null {
  const bar = key.lastIndexOf("|");
  if (bar < 0) return null;
  const label = key.slice(0, bar);
  const assets = key
    .slice(bar + 1)
    .split(",")
    .filter((path) => path !== "");
  if (assets.length === 0) return null;
  return { label: label === "" ? null : label, assets };
}

/** When each build was last run or reloaded toward, by buildKey(), in ms since 1970. */
export type Noted = Record<string, number>;

export interface DemoVersionDeps {
  /** The build this page is running, or null if it cannot tell. */
  current: () => Build | null;
  /** The build the host serves now, or null (offline, error, another page). */
  latest: () => Promise<Build | null>;
  safety: () => UpdateSafety;
  /**
   * A count that goes up each time the person taps, types or opens another screen (activity.ts).
   * The check reloads only if it has not moved since the app came to the front.
   */
  activity: () => number;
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

  /**
   * Notes a build as run or reloaded toward, now. Earlier notes of the same build (the running
   * page's list grows as screens open, so its name changes) are folded into this one, so a page
   * that is used a lot cannot push older builds out of the record.
   */
  function note(build: Build) {
    const now = deps.now();
    const others = Object.entries(freshNoted(deps.loadNoted(), now)).filter(([key]) => {
      const earlier = buildFromKey(key);
      return earlier === null || !sameBuild(build, earlier);
    });
    const noted: Noted = Object.fromEntries(others);
    noted[buildKey(build)] = now;
    deps.saveNoted(freshNoted(noted, now));
  }

  /**
   * True when this session ran, or reloaded toward, this build a short while ago. Compared with
   * sameBuild(), not by name: a running page names more files than the host's copy of the same
   * build does.
   */
  function seenRecently(build: Build): boolean {
    return Object.keys(freshNoted(deps.loadNoted(), deps.now())).some((key) => {
      const seen = buildFromKey(key);
      return seen !== null && sameBuild(seen, build);
    });
  }

  async function runCheck() {
    if (stopped || !deps.isOnline()) return;
    const mine = deps.current();
    if (mine === null) return;
    // Noted before the host is asked, on every check: the build this page runs is one the next
    // page must not be sent back to, even if this page opened it from the phone's cache.
    note(mine);
    let theirs: Build | null;
    try {
      theirs = await deps.latest();
    } catch {
      // Offline after all, the host is down, or it took too long. The next return to the front
      // tries again.
      return;
    }
    if (theirs === null) return;
    if (sameBuild(mine, theirs)) {
      target = null;
      return;
    }
    // This session already ran this build, or reloaded toward it, a short while ago, and this
    // page is not it: the host's copies disagree. Either it is an older build than this one, or
    // the last reload toward it brought the old page back. Wait until the copies agree.
    target = seenRecently(theirs) ? null : theirs;
  }

  function check(): Promise<void> {
    // One at a time: a quick hide and show must not start two fetches and two reloads.
    checking ??= runCheck().finally(() => {
      checking = null;
    });
    return checking;
  }

  /** `since`: the activity count when the app came to the front. */
  function reloadIfSafe(since: number) {
    if (target === null || reloading || stopped) return;
    // The person has started using the app while the check was out: not now. The target stays,
    // so the next return to the front reloads.
    if (deps.activity() !== since) return;
    if (!canUpdateNow(deps.safety())) return;
    reloading = true;
    note(target);
    deps.beforeReload();
    deps.reload();
  }

  async function atSafeMoment() {
    const since = deps.activity();
    await check();
    reloadIfSafe(since);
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

/**
 * Asks the host for this page again, past the phone's own cache, and reads its build. Gives up
 * (rejects) after `timeoutMs`, reading the page included, so a slow answer never lands mid-use.
 */
export async function fetchLatestBuild(
  pageUrl: string,
  timeoutMs: number = CHECK_TIMEOUT_MS,
): Promise<Build | null> {
  // AbortController with a timer rather than AbortSignal.timeout(), which older iPhones lack.
  const controller = new AbortController();
  // The time limit holds for reading the page too, even where a browser keeps reading a body
  // after the abort.
  const timedOut = new Promise<never>((_resolve, reject) => {
    controller.signal.addEventListener("abort", () => {
      reject(new DOMException("The check took too long", "AbortError"));
    });
  });
  // Nobody may be waiting on it when it fires (the answer came first): no unhandled rejection.
  timedOut.catch(() => undefined);
  const timer = setTimeout(() => {
    controller.abort();
  }, timeoutMs);
  try {
    const response = await Promise.race([
      fetch(pageUrl, { cache: "no-cache", credentials: "same-origin", signal: controller.signal }),
      timedOut,
    ]);
    if (!response.ok) return null;
    const html = await Promise.race([response.text(), timedOut]);
    return buildInHtml(html, response.url || pageUrl);
  } finally {
    clearTimeout(timer);
  }
}

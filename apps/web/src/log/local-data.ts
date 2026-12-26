import type { LogSync, SyncStatus } from "./engine";

/**
 * The one door to this phone's copy of the log (docs/data-map.md, "On the phone"), and the only
 * log code in the first load. It is small on purpose: the sync engine and IndexedDB code load
 * as their own file, only once someone is signed in.
 *
 * Threat model #13: on sign-out (this phone or everywhere), on account deletion, and whenever
 * the server says this phone is no longer signed in, wipeLocalData() deletes the app's whole
 * IndexedDB database. A 401 to a sync request is first checked with GET /api/me by the session
 * layer (src/session.tsx), because it can also mean the cookie was just replaced (adding an
 * owner ends the old token while a sync request may still be out with it). Unsent changes are
 * lost only when /api/me says 401 too: that is the accepted trade for never leaving a family's
 * data on a phone that is no longer signed in.
 */

/** The app's IndexedDB database: this account's entries, the outbox, and the last rev seen. */
export const LOCAL_DB_NAME = "tummy-time";

let running: Promise<LogSync> | null = null;
/** The same engine as `running`, once it has loaded, for callers that cannot wait. */
let loaded: LogSync | null = null;
let onUnauthorized: () => void = () => undefined;
/** The caregiver using this phone (ADR 0015), from /api/me. Memory only. */
let caregiverId: string | null = null;

/**
 * Who is using this phone, so a new entry shows their name before the server confirms it. The
 * server tags the entry itself, from the session; this is only for the screen.
 */
export function setCurrentCaregiver(id: string | null): void {
  caregiverId = id;
}

/** Who wants to know when a new engine starts (the log screens, src/log/useLogSync.ts). */
const engineListeners = new Set<() => void>();

/** The session layer says what to do when the server answers 401 to a sync request. */
export function setUnauthorizedHandler(handler: () => void): void {
  onUnauthorized = handler;
}

/**
 * Calls `listener` each time startLogSync() starts a new engine, which happens after a 401 that
 * /api/me did not confirm. Answers a function that stops the calls.
 */
export function onNewLogSync(listener: () => void): () => void {
  engineListeners.add(listener);
  return () => {
    engineListeners.delete(listener);
  };
}

/**
 * Loads and starts sync (once). Safe to call again: answers the same engine, until a 401 stops
 * that engine; the next call then starts a new one over the same copy of the log.
 */
export function startLogSync(): Promise<LogSync> {
  if (running !== null) return running;
  const starting: Promise<LogSync> = import("./engine").then(
    (m) => {
      const engine = m.createLogSync({
        onUnauthorized: () => {
          // Signed out (or closing) already: wipeLocalData() and stopLogSync() forget the engine
          // at once and stop it a step later. A 401 in that step is about the session that is
          // gone, and must not put "ended" in place of the reason the person chose.
          if (running !== starting) return;
          // The engine has stopped itself and will not start again. Forget it, so that once
          // the session layer has checked that this phone is still signed in, startLogSync()
          // starts a new one. Nothing is deleted here: only the session layer decides that.
          running = null;
          loaded = null;
          onUnauthorized();
        },
        currentCaregiverId: () => caregiverId,
      });
      engine.start();
      loaded = engine;
      for (const listener of engineListeners) listener();
      return engine;
    },
    (error: unknown) => {
      // The code could not load (no signal on first open). The next call tries again.
      if (running === starting) running = null;
      throw error;
    },
  );
  running = starting;
  return starting;
}

/** Stops sync without deleting anything (the app is closing). */
export function stopLogSync(): void {
  const engine = running;
  running = null;
  loaded = null;
  void engine?.then((e) => {
    e.stop();
  });
}

/**
 * Before a deliberate sign-out: tries once to send every unsent change. Answers how many are
 * still unsent (0 when everything reached the server, or sync never started).
 */
export async function sendBeforeSignOut(): Promise<number> {
  if (running === null) return 0;
  const engine = await running;
  return engine.sendNow();
}

function deleteDatabase(name: string): Promise<void> {
  if (typeof indexedDB === "undefined") return Promise.resolve();
  return new Promise((resolve, reject) => {
    const request = indexedDB.deleteDatabase(name);
    request.onsuccess = () => {
      resolve();
    };
    request.onerror = () => {
      reject(request.error ?? new Error("Could not delete the local database."));
    };
    // "blocked" means another tab still has it open. Every tab's engine closes its connection
    // when asked (see store.ts), and then this request goes on to succeed.
  });
}

/**
 * Stops sync and deletes this phone's whole copy of the log, outbox included. The engine is
 * stopped first, so nothing can write to the database (or make a new one) after it is gone.
 */
export async function wipeLocalData(): Promise<void> {
  caregiverId = null;
  const engine = running;
  running = null;
  loaded = null;
  if (engine) {
    try {
      (await engine).stop();
    } catch {
      // The engine never loaded (for example, offline at first open). Nothing to stop.
    }
  }
  await deleteDatabase(LOCAL_DB_NAME);
  // Research events waiting to be sent go too (Block 10). Imported when needed so this module
  // does not depend on the study code at load time.
  const { wipeStudyData } = await import("../study/recorder");
  await wipeStudyData();
}

/** What sync is doing right now, for the update rule (src/update/). Null when it is not running. */
export interface SyncActivity {
  /** A save on this phone, or a send or pull, is under way. */
  busy: boolean;
  /** Changes waiting in the outbox. */
  pending: number;
  status: SyncStatus;
}

export function syncActivity(): SyncActivity | null {
  if (loaded === null) return null;
  const state = loaded.getState();
  return { busy: loaded.isBusy(), pending: state.pending, status: state.status };
}

/**
 * Whether this phone holds a copy of the log, which it does only while signed in: the database
 * is deleted on every sign-out, account deletion, 401, and before every sign-in. The session
 * layer asks this when the server cannot be reached (src/session.tsx).
 *
 * It never creates the database. indexedDB.databases() lists without opening. Where that is
 * missing, the database is opened without a version: if it did not exist, the browser starts
 * creating it and asks for an upgrade, and aborting that upgrade cancels the creation, so
 * nothing is left behind.
 */
export async function localDataExists(given?: IDBFactory): Promise<boolean> {
  // A browser with IndexedDB switched off has none at all.
  const factory = given ?? (globalThis as { indexedDB?: IDBFactory }).indexedDB;
  if (factory === undefined) return false;
  // Older Safari has no databases(), whatever the type definitions say.
  if ("databases" in factory) {
    try {
      return (await factory.databases()).some((d) => d.name === LOCAL_DB_NAME);
    } catch {
      // Some browsers list only in a secure context, or refuse in private mode. Fall through.
    }
  }
  return new Promise((resolve) => {
    let request: IDBOpenDBRequest;
    try {
      request = factory.open(LOCAL_DB_NAME);
    } catch {
      resolve(false);
      return;
    }
    request.onupgradeneeded = () => {
      // Only a database that did not exist yet needs an upgrade when opened with no version.
      request.transaction?.abort();
    };
    request.onsuccess = () => {
      request.result.close();
      resolve(true);
    };
    request.onerror = (event) => {
      // Aborted above (it did not exist), or storage is blocked: either way, no copy here.
      event.preventDefault();
      resolve(false);
    };
  });
}

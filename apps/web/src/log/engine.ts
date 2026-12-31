import {
  babiesResponseReadSchema,
  logEntryReadSchema,
  logsPageReadSchema,
  type BabyRead,
  type LogEntry,
  type PutLogBody,
} from "@tummy/shared";
import { apiCall, type ApiFailure, type ApiResult } from "../api";
import { openLogStore, type LocalEntry, type LogStore, type OutboxChange } from "./store";
import { recordEvent } from "../study/recorder";
import { REQUEST_TIMEOUT_MS, retryDelay } from "./retry";

/**
 * SYNC (ADR 0005, ADR 0009). The server is the source of truth; this phone keeps a copy.
 *
 * - Every change is saved on the phone first and queued in the outbox (store.ts), then sent.
 * - The outbox sends one change at a time, oldest first. A change the server cannot reach
 *   waits and is tried again after 2 s, 4 s, 8 s ... up to 5 minutes, a little shorter at
 *   random so many phones do not all come back at once; and at once when the browser says it is
 *   online again or the app comes back to the front.
 * - A change the server refuses for good (400, 404) leaves the outbox, and its entry is marked
 *   "not saved". An edit is sent with If-Match: * (ADR 0016); a 412 to it means the entry is no
 *   longer on the server for this account (another phone deleted it), so it leaves the outbox and
 *   the entry is removed here too, the same as when that delete is pulled. A 401 stops this engine for good and tells the session layer, which asks
 *   GET /api/me: only a 401 there wipes this phone's copy; a 200 starts a new engine over it.
 * - The phone pulls "everything after the last rev seen" when sync starts, when the app comes
 *   back to the front, and each time the outbox empties, asking again while the server says
 *   there is more.
 */

export type SyncStatus = "saved" | "local" | "unreachable";

export interface SyncState {
  /** False until this phone's copy has been read from IndexedDB. */
  ready: boolean;
  /** Entries to show: not deleted, newest start time first. */
  entries: LocalEntry[];
  /** Changes waiting to be sent. */
  pending: number;
  status: SyncStatus;
  /**
   * True when a change had to wait on this phone (a send failed: offline, or the server could not
   * be reached) and has now been taken by the server. The Log says "Saved" only then: a time that
   * went straight through already has its own "Saved" message, and on an empty log there was no
   * save to report. False again after a refusal, or once a later change goes straight through.
   * Kept in memory only; never stored.
   */
  savedAfterWaiting: boolean;
  /** The family's babies as last read from the server, hidden ones too (ADR 0026). */
  babies: BabyRead[];
  /**
   * True once this phone has read the family's babies from the server at least once (now or on an
   * earlier visit). Until then an empty list means "not known yet", not "no babies": a new phone
   * must not offer "Add your baby" to a family that already has babies.
   */
  babiesKnown: boolean;
}

export interface LogSync {
  start(): void;
  stop(): void;
  getState: () => SyncState;
  subscribe: (listener: () => void) => () => void;
  /** Logs a new tummy time. Answers the new entry. */
  add(body: PutLogBody): Promise<LocalEntry>;
  /** Deletes an entry. Answers it as it was, for Undo. */
  remove(id: string): Promise<LocalEntry | undefined>;
  /**
   * Changes when an entry started and how long it lasted: the same entry, the same ID, sent as
   * a PUT. Who logged it stays as it was, never the person editing (the server keeps its own tag
   * the same way, ADR 0015). Answers the entry as it is now, or undefined when it is not on this
   * phone (deleted here, or a delete from another phone already pulled).
   *
   * An entry the server has confirmed is sent with If-Match: * (ADR 0016): the server changes it
   * only if it is still there, so an edit can never bring back an entry another phone deleted
   * before this phone heard of it. That edit is then dropped and the entry removed here. An entry
   * the server has not confirmed yet (its first save still queued, on its way, or refused) is
   * sent as a plain PUT, which creates it.
   */
  update(id: string, body: PutLogBody): Promise<LocalEntry | undefined>;
  /** Undo: puts a deleted entry back exactly as it was. */
  restore(entry: LocalEntry): Promise<void>;
  /**
   * Stores the family's babies after a baby was added, changed, hidden or deleted here
   * (src/babies/api.ts), then syncs: a deleted baby's times come back changed from the server.
   */
  setBabies(babies: BabyRead[]): Promise<void>;
  /** Tries once, now, to send everything queued. Answers how many changes are still unsent. */
  sendNow(): Promise<number>;
  /**
   * True while a change is being saved on this phone, or a send or pull is under way. The app
   * never reloads itself then (src/update/), so no save is cut off half way.
   */
  isBusy(): boolean;
}

/** What the engine needs from the outside world. Tests pass their own. */
export interface SyncDeps {
  onUnauthorized: () => void;
  openStore?: (onClosed: () => void) => Promise<LogStore>;
  call?: typeof apiCall;
  setTimer?: (fn: () => void, ms: number) => unknown;
  clearTimer?: (handle: unknown) => void;
  random?: () => number;
  isOnline?: () => boolean;
  newId?: () => string;
  /** Where to listen for "online" and "visibilitychange". */
  events?: { window: EventTarget; document: Document };
  /** Who is using this phone (ADR 0015), shown on a new entry until the server confirms it. */
  currentCaregiverId?: () => string | null;
}

// The waits between tries live in retry.ts, shared with the session layer.
export { FIRST_RETRY_MS, MAX_RETRY_MS, REQUEST_TIMEOUT_MS, retryDelay } from "./retry";

/** Failures that will never succeed if sent again. */
function isPermanent(error: ApiFailure): boolean {
  return (
    error === "bad_request" ||
    error === "not_found" ||
    error === "precondition_failed" ||
    error === "payload_too_large" ||
    error === "unsupported_media_type"
  );
}

function visible(entries: LocalEntry[]): LocalEntry[] {
  return entries
    .filter((e) => e.deletedAt === null)
    .sort((x, y) => Date.parse(y.startedAt) - Date.parse(x.startedAt));
}

type Step = "done" | "retry" | "stopped";

export function createLogSync(deps: SyncDeps): LogSync {
  const call = deps.call ?? apiCall;
  const setTimer = deps.setTimer ?? ((fn: () => void, ms: number) => setTimeout(fn, ms));
  const clearTimer =
    deps.clearTimer ??
    ((handle: unknown) => {
      clearTimeout(handle as ReturnType<typeof setTimeout>);
    });
  const random = deps.random ?? Math.random;
  const isOnline = deps.isOnline ?? (() => navigator.onLine);
  const newId = deps.newId ?? (() => crypto.randomUUID());
  const openStore = deps.openStore ?? openLogStore;

  let store: LogStore | null = null;
  let opening: Promise<LogStore> | null = null;
  let stopped = false;
  let state: SyncState = {
    ready: false,
    entries: [],
    pending: 0,
    status: "saved",
    savedAfterWaiting: false,
    babies: [],
    babiesKnown: false,
  };
  /**
   * `waited`: a send failed while changes were in the outbox, so they waited on this phone. Reset
   * when the outbox is empty. `savedAfterWaiting`: set by a real success that follows a wait,
   * never by the outbox emptying (a refused change also leaves it). In memory only.
   */
  let waited = false;
  let savedAfterWaiting = false;
  const listeners = new Set<() => void>();
  /** stop() can run while a request is out, so this is read again after every wait. */
  const isStopped = () => stopped;

  /** Set when the last send or pull could not reach the server; cleared by the next success. */
  let unreachable = false;
  let failures = 0;
  let retryHandle: unknown = null;
  let running: Promise<void> | null = null;
  let again = false;
  /** Changes being written to IndexedDB right now (see change()). */
  let saving = 0;

  function emit(next: SyncState) {
    state = next;
    for (const listener of listeners) listener();
  }

  function statusNow(pending: number): SyncStatus {
    if (unreachable && isOnline()) return "unreachable";
    return pending > 0 ? "local" : "saved";
  }

  async function refresh(): Promise<void> {
    if (store === null || stopped) return;
    const [all, pending, babies, babiesKnown] = await Promise.all([
      store.allEntries(),
      store.pendingCount(),
      store.babies(),
      store.babiesKnown(),
    ]);
    if (isStopped()) return;
    // Changes already waiting when this phone's copy is first read were left from before (the app
    // closed offline, or a sign-in check stopped the last sync): they have waited.
    if (!state.ready && pending > 0) waited = true;
    emit({
      ready: true,
      entries: visible(all),
      pending,
      status: statusNow(pending),
      savedAfterWaiting,
      babies,
      babiesKnown,
    });
  }

  function getStore(): Promise<LogStore> {
    opening ??= openStore(() => {
      // This database is being deleted (sign-out, here or in another tab). Stop at once.
      stop();
    }).then(
      (s) => {
        store = s;
        if (stopped) s.close();
        return s;
      },
      (error: unknown) => {
        // IndexedDB could not open (for example, storage is blocked). Try again next time.
        opening = null;
        throw error;
      },
    );
    return opening;
  }

  function signal(): AbortSignal {
    return AbortSignal.timeout(REQUEST_TIMEOUT_MS);
  }

  function send(change: OutboxChange): Promise<ApiResult<LogEntry>> {
    const path = `/api/logs/${change.id}`;
    if (change.op === "delete") {
      return call(path, logEntryReadSchema, { method: "DELETE", signal: signal() });
    }
    return call(path, logEntryReadSchema, {
      method: "PUT",
      body: change.body,
      signal: signal(),
      // An edit: change it only if it is still there (ADR 0016). A row queued before this mark
      // existed has no ifExists and goes as a plain PUT, as it always did.
      ...(change.ifExists === true ? { ifMatch: "*" as const } : {}),
    });
  }

  /** Handles a failed request. Answers what the loop should do next. */
  function failed(error: ApiFailure): Step {
    if (error === "unauthorized") {
      stop();
      deps.onUnauthorized();
      return "stopped";
    }
    unreachable = true;
    // Out of reach again: an earlier "Saved" is old news, and must not come back when it clears.
    savedAfterWaiting = false;
    return "retry";
  }

  async function flushOutbox(s: LogStore): Promise<Step> {
    for (;;) {
      if (stopped) return "stopped";
      const change = await s.nextChange();
      if (change === undefined) {
        waited = false;
        return "done";
      }
      const result = await send(change);
      if (isStopped()) return "stopped";
      if (result.ok) {
        await s.changeSent(change, result.data);
        savedAfterWaiting = waited;
      } else if (change.op === "delete" && result.error === "not_found") {
        // Not on the server for this account: the delete has nothing left to do.
        await s.changeSent(change, null);
        savedAfterWaiting = waited;
      } else if (
        change.op === "put" &&
        change.ifExists === true &&
        result.error === "precondition_failed"
      ) {
        // An edit of an entry that is no longer on the server (deleted on another phone). The
        // delete wins: drop the edit and the entry here. Waiting for the pull is not enough: a
        // pull made while the edit was queued may already have passed that delete's rev.
        await s.changeSent(change, null);
        savedAfterWaiting = false;
      } else if (isPermanent(result.error)) {
        await s.changeRefused(change);
        savedAfterWaiting = false;
      } else {
        const step = failed(result.error);
        // Only a send that failed makes a change wait; a failed pull with nothing to send does not.
        if (step === "retry") waited = true;
        return step;
      }
      unreachable = false;
      failures = 0;
      await refresh();
    }
  }

  /**
   * Reads the family's babies (ADR 0026), before the times, so a time never arrives before its
   * baby. The list is short, so it is read whole each time: a hide or a delete on another phone
   * arrives that way.
   * - A server from before baby profiles answers 404: then there are none, and the list kept here
   *   is dropped, so the screens stop offering a baby that server would refuse. The babies are
   *   then not known, which is not the same as a family with no babies: answers kept on this
   *   phone for its babies stay until a server with babies says which are gone.
   * - A sign-in that ended stops the sync, as for the times.
   * - Anything else (no signal, an answer this phone cannot read) keeps the list it has and goes
   *   on to the times: the babies must never stop the log from syncing.
   */
  async function pullBabies(s: LogStore): Promise<Step> {
    if (stopped) return "stopped";
    const result = await call("/api/babies", babiesResponseReadSchema, { signal: signal() });
    if (isStopped()) return "stopped";
    if (result.ok) {
      await s.saveBabies(result.data.babies);
    } else if (result.error === "unauthorized") {
      return failed(result.error);
    } else if (result.error === "not_found") {
      await s.forgetBabies();
    }
    return "done";
  }

  async function pullAll(s: LogStore): Promise<Step> {
    for (;;) {
      if (stopped) return "stopped";
      const since = await s.lastRev();
      const result = await call(`/api/logs?since=${String(since)}`, logsPageReadSchema, {
        signal: signal(),
      });
      if (isStopped()) return "stopped";
      if (!result.ok) return failed(result.error);
      await s.applyPull(result.data.entries, result.data.latestRev);
      unreachable = false;
      failures = 0;
      if (!result.data.more) return "done";
    }
  }

  function scheduleRetry() {
    if (stopped) return;
    failures += 1;
    if (retryHandle !== null) clearTimer(retryHandle);
    retryHandle = setTimer(
      () => {
        retryHandle = null;
        sync();
      },
      retryDelay(failures, random),
    );
  }

  async function cycle(): Promise<void> {
    const s = await getStore();
    if (stopped) return;
    let step = await flushOutbox(s);
    // Pull once the outbox is empty, so a pull never overwrites a change still waiting to go.
    if (step === "done") step = await pullBabies(s);
    if (step === "done") step = await pullAll(s);
    await refresh();
    if (step === "retry") scheduleRetry();
  }

  /** Runs `work` when no other send or pull is running, so changes go one at a time. */
  async function exclusive<T>(work: () => Promise<T>): Promise<T> {
    while (running) await running;
    const done = work();
    const mine = done.then(
      () => undefined,
      () => undefined,
    );
    running = mine;
    try {
      return await done;
    } finally {
      if (running === mine) running = null;
      if (again) {
        again = false;
        sync();
      }
    }
  }

  /** Runs one send-then-pull cycle now, or right after the one already running. */
  function sync(): void {
    if (stopped) return;
    if (running) {
      again = true;
      return;
    }
    if (retryHandle !== null) {
      clearTimer(retryHandle);
      retryHandle = null;
    }
    void exclusive(cycle).catch(() => {
      // IndexedDB failed (storage full, or the database was deleted under us). Try later.
      scheduleRetry();
    });
  }

  const onOnline = () => {
    sync();
  };
  const onOffline = () => {
    void refresh();
  };
  const onVisibility = () => {
    const doc = deps.events?.document ?? document;
    if (doc.visibilityState === "visible") sync();
  };

  function stop(): void {
    if (stopped) return;
    stopped = true;
    if (retryHandle !== null) clearTimer(retryHandle);
    retryHandle = null;
    const win = deps.events?.window ?? window;
    const doc = deps.events?.document ?? document;
    win.removeEventListener("online", onOnline);
    win.removeEventListener("offline", onOffline);
    doc.removeEventListener("visibilitychange", onVisibility);
    store?.close();
    listeners.clear();
  }

  async function change(entry: LocalEntry, outbox: Parameters<LogStore["saveChange"]>[1]) {
    saving += 1;
    try {
      const s = await getStore();
      if (stopped) throw new Error("Sync has stopped.");
      await s.saveChange(entry, outbox);
      await refresh();
    } finally {
      saving -= 1;
    }
    sync();
  }

  return {
    start() {
      const win = deps.events?.window ?? window;
      const doc = deps.events?.document ?? document;
      win.addEventListener("online", onOnline);
      win.addEventListener("offline", onOffline);
      doc.addEventListener("visibilitychange", onVisibility);
      void getStore()
        .then(refresh)
        .then(sync)
        .catch(() => {
          scheduleRetry();
        });
    },
    stop,
    getState: () => state,
    subscribe: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },

    async add(body) {
      const entry: LocalEntry = {
        id: newId(),
        startedAt: body.startedAt,
        durationSeconds: body.durationSeconds,
        deletedAt: null,
        rev: null,
        notSaved: false,
        caregiverId: deps.currentCaregiverId?.() ?? null,
        babyId: body.babyId ?? null,
      };
      await change(entry, { op: "put", body });
      // Research event (Block 10): how long, never when. Nothing unless the study is on.
      recordEvent({ type: "log_session", durationSeconds: body.durationSeconds });
      return entry;
    },

    async remove(id) {
      const s = await getStore();
      const entry = (await s.allEntries()).find((e) => e.id === id);
      if (entry === undefined) return undefined;
      await change({ ...entry, deletedAt: new Date().toISOString() }, { op: "delete" });
      return entry;
    },

    async update(id, body) {
      const s = await getStore();
      const entry = (await s.allEntries()).find((e) => e.id === id && e.deletedAt === null);
      if (entry === undefined) return undefined;
      // No research event: an edit is the same tummy time, not a new one.
      const before = entry.babyId ?? null;
      const babyId = body.babyId === undefined ? before : body.babyId;
      const edited: LocalEntry = {
        ...entry,
        startedAt: body.startedAt,
        durationSeconds: body.durationSeconds,
        notSaved: false,
        babyId,
      };
      const times = { startedAt: body.startedAt, durationSeconds: body.durationSeconds };
      // rev is set once the server has confirmed the entry. Until then this edit must create it,
      // so it carries the baby. An edit of a confirmed entry sends the baby only when it changed,
      // so two people fixing two things both win (ADR 0026). (The store also keeps it a plain PUT
      // while the first save is still queued, and keeps a queued baby change.)
      await change(
        edited,
        entry.rev === null
          ? // A baby, or a baby cleared (null must reach the server, or a queued create would keep
            // the old one). With no baby before or after, none is sent, as before babies.
            {
              op: "put",
              body: { ...times, ...((babyId !== null || before !== null) && { babyId }) },
            }
          : {
              op: "put",
              body: { ...times, ...(babyId !== before && { babyId }) },
              ifExists: true,
            },
      );
      return edited;
    },

    async restore(entry) {
      // Undo carries the baby as this phone has it: it may have to create the entry again (its
      // first save never reached the server), and the delete it undoes may have replaced a queued
      // change of the baby (a clear included) in the outbox. With no baby, it sends null whenever
      // this family has babies, so a cleared baby stays cleared; a server from before babies
      // (no babies here, after its 404) gets no babyId, as before.
      const familyHasBabies = (await (await getStore()).babies()).length > 0;
      const babyId = entry.babyId ?? null;
      await change(
        { ...entry, deletedAt: null, notSaved: false },
        {
          op: "put",
          body: {
            startedAt: entry.startedAt,
            durationSeconds: entry.durationSeconds,
            ...((babyId !== null || familyHasBabies) && { babyId }),
          },
        },
      );
    },

    async setBabies(babies) {
      const s = await getStore();
      if (stopped) return;
      await s.saveBabies(babies);
      await refresh();
      sync();
    },

    async sendNow() {
      if (stopped) return 0;
      return exclusive(async () => {
        const s = await getStore();
        const step = await flushOutbox(s);
        if (step === "stopped") return 0;
        await refresh();
        if (step === "retry") scheduleRetry();
        return s.pendingCount();
      });
    },

    isBusy: () => saving > 0 || running !== null,
  };
}

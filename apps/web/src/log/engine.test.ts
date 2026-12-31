import { afterEach, describe, expect, it } from "vitest";
import type { BabyRead, LogEntry, PutLogBody } from "@tummy/shared";
import type { ApiFailure, ApiResult, Parser } from "../api";
import { createLogSync, FIRST_RETRY_MS, MAX_RETRY_MS, retryDelay, type LogSync } from "./engine";
import { openLogStore, type LogStore } from "./store";

/**
 * The sync engine against a small in-memory stand-in for the server and a real (fake-indexeddb)
 * IndexedDB. Timers are a hand-driven fake, so retries and their waits are checked exactly.
 */

interface Request {
  method: string;
  path: string;
  body?: unknown;
  ifMatch?: string;
}

/** A tiny server with the same rules as the real one: one rev counter, last write wins. */
function fakeServer() {
  let rev = 0;
  const rows = new Map<string, LogEntry>();
  const requests: Request[] = [];
  const babyRequests: string[] = [];
  /** Failures to answer with instead, one per request, in order ("ok" lets one through). */
  const failNext: (ApiFailure | "ok")[] = [];
  let pageSize = 500;
  /** While true, every request fails as if there were no network. */
  const state = { down: false };
  /** When set, the next request is stored at once but its answer waits until this resolves. */
  let hold: Promise<void> | null = null;
  /**
   * The family's babies (ADR 0026), read whole before each pull. Its own failure queue, so the
   * log tests' `failNext` keeps counting log requests only; `state.down` stops it too.
   */
  const babies: BabyRead[] = [];
  const babiesFailNext: (ApiFailure | "ok")[] = [];

  /** Stores an entry as the server would. Who logged it is not known here, as on a new phone. */
  function write(
    entry: Omit<LogEntry, "rev" | "caregiverId"> & { caregiverId?: string | null },
  ): LogEntry {
    rev += 1;
    const stored = { caregiverId: null, ...entry, rev };
    rows.set(entry.id, stored);
    return stored;
  }

  const call = <T>(
    path: string,
    schema: Parser<T>,
    options: { method?: string; body?: unknown; ifMatch?: string } = {},
  ): Promise<ApiResult<T>> => {
    const method = options.method ?? "GET";
    if (path === "/api/babies") {
      babyRequests.push(method);
      const failed = state.down ? "network" : babiesFailNext.shift();
      if (failed !== undefined && failed !== "ok") {
        return Promise.resolve({ ok: false, error: failed });
      }
      const parsed = schema.safeParse({ babies });
      return Promise.resolve(
        parsed.success ? { ok: true, data: parsed.data } : { ok: false, error: "unexpected" },
      );
    }
    requests.push({
      method,
      path,
      ...(options.body !== undefined ? { body: options.body } : {}),
      ...(options.ifMatch !== undefined ? { ifMatch: options.ifMatch } : {}),
    });
    const failure = state.down ? "network" : failNext.shift();
    if (failure !== undefined && failure !== "ok") {
      return Promise.resolve({ ok: false, error: failure });
    }
    const waitFor = hold;
    hold = null;
    const answer = (data: unknown): Promise<ApiResult<T>> => {
      const parsed = schema.safeParse(data);
      const result: ApiResult<T> = parsed.success
        ? { ok: true, data: parsed.data }
        : { ok: false, error: "unexpected" };
      return waitFor ? waitFor.then(() => result) : Promise.resolve(result);
    };
    if (method === "GET") {
      const since = Number(new URL(path, "http://x").searchParams.get("since"));
      const all = [...rows.values()].filter((r) => r.rev > since).sort((a, b) => a.rev - b.rev);
      const entries = all.slice(0, pageSize);
      return answer({
        entries,
        latestRev: entries.at(-1)?.rev ?? since,
        more: all.length > pageSize,
      });
    }
    const id = path.split("/").at(-1) ?? "";
    if (method === "PUT") {
      const body = options.body as PutLogBody;
      // As on the real server (ADR 0016): with If-Match, change only an entry that is live.
      const live = rows.get(id);
      if (options.ifMatch !== undefined && live?.deletedAt !== null) {
        const refused: ApiResult<T> = { ok: false, error: "precondition_failed" };
        return waitFor ? waitFor.then(() => refused) : Promise.resolve(refused);
      }
      // As on the real server, an edit keeps who logged the entry (ADR 0015).
      const caregiverId = rows.get(id)?.caregiverId ?? null;
      // A missing babyId leaves the baby as it was (ADR 0026).
      const babyId = body.babyId === undefined ? (rows.get(id)?.babyId ?? null) : body.babyId;
      return answer(write({ id, ...body, babyId, deletedAt: null, caregiverId }));
    }
    const existing = rows.get(id);
    if (!existing) return Promise.resolve({ ok: false, error: "not_found" });
    if (existing.deletedAt !== null) return answer(existing);
    return answer(write({ ...existing, deletedAt: "2026-11-10T12:00:00.000Z" }));
  };

  return {
    call: call as unknown as typeof import("../api").apiCall,
    requests,
    babies,
    babiesFailNext,
    babyRequests,
    failNext,
    state,
    rows,
    write,
    setPageSize(n: number) {
      pageSize = n;
    },
    /** Holds the answer to the next request until the returned function is called. */
    holdNext(): () => void {
      let release: () => void = () => undefined;
      hold = new Promise<void>((resolve) => {
        release = resolve;
      });
      return release;
    },
  };
}

/** A fake timer: nothing runs until the test says so. */
function fakeTimers() {
  const pending: { fn: () => void; ms: number }[] = [];
  return {
    pending,
    setTimer: (fn: () => void, ms: number) => {
      const t = { fn, ms };
      pending.push(t);
      return t;
    },
    clearTimer: (handle: unknown) => {
      const i = pending.indexOf(handle as { fn: () => void; ms: number });
      if (i >= 0) pending.splice(i, 1);
    },
    /** Runs the timer that is waiting, and answers how long it was set for. */
    fire(): number {
      const t = pending.shift();
      if (!t) throw new Error("No timer is waiting.");
      t.fn();
      return t.ms;
    },
  };
}

const START = "2026-11-10T09:00:00.000Z";
const body = (durationSeconds: number, startedAt = START): PutLogBody => ({
  startedAt,
  durationSeconds,
});

let engines: LogSync[] = [];
afterEach(() => {
  for (const e of engines) e.stop();
  engines = [];
});

function setup(options: { online?: boolean; random?: number; caregiverId?: string } = {}) {
  const server = fakeServer();
  const timers = fakeTimers();
  const events = { window: new EventTarget(), document: new EventTarget() as Document };
  Object.defineProperty(events.document, "visibilityState", {
    value: "visible",
    configurable: true,
  });
  let online = options.online ?? true;
  let unauthorized = 0;
  let ids = 0;
  let store: LogStore | null = null;
  const engine = createLogSync({
    onUnauthorized: () => {
      unauthorized += 1;
    },
    call: server.call,
    setTimer: timers.setTimer,
    clearTimer: timers.clearTimer,
    random: () => options.random ?? 0.5,
    isOnline: () => online,
    newId: () => {
      ids += 1;
      return `00000000-0000-4000-8000-${String(ids).padStart(12, "0")}`;
    },
    openStore: async (onClosed) => {
      store = await openLogStore(onClosed);
      return store;
    },
    events,
    currentCaregiverId: () => options.caregiverId ?? null,
  });
  engines.push(engine);
  return {
    engine,
    server,
    timers,
    events,
    setOnline(v: boolean) {
      online = v;
    },
    unauthorized: () => unauthorized,
    store: () => {
      if (!store) throw new Error("store not open yet");
      return store;
    },
  };
}

/** Waits until the engine has nothing left to do right now. */
async function settle(): Promise<void> {
  for (let i = 0; i < 20; i += 1) {
    await new Promise((resolve) => setTimeout(resolve, 0));
  }
}

describe("retryDelay", () => {
  it("doubles from 2 s and stops at 5 minutes", () => {
    const noJitter = () => 1;
    expect([1, 2, 3, 4, 5].map((n) => retryDelay(n, noJitter))).toEqual([
      2000, 4000, 8000, 16000, 32000,
    ]);
    expect(retryDelay(8, noJitter)).toBe(256_000);
    expect(retryDelay(9, noJitter)).toBe(MAX_RETRY_MS);
    expect(retryDelay(500, noJitter)).toBe(MAX_RETRY_MS);
  });

  it("jitter only ever shortens the wait, by at most a quarter", () => {
    expect(retryDelay(1, () => 0)).toBe(FIRST_RETRY_MS * 0.75);
    expect(retryDelay(1, () => 0.999)).toBeLessThanOrEqual(FIRST_RETRY_MS);
    expect(retryDelay(50, () => 0)).toBe(MAX_RETRY_MS * 0.75);
  });
});

describe("the outbox", () => {
  it("says a time was saved after waiting only when it waited: not on open, not straight through", async () => {
    const s = setup();
    s.engine.start();
    await settle();
    expect(s.engine.getState().ready).toBe(true);
    expect(s.engine.getState().savedAfterWaiting).toBe(false);
    // Straight through: its own message says it was saved, so this stays false.
    await s.engine.add(body(30));
    await settle();
    expect(s.engine.getState().pending).toBe(0);
    expect(s.engine.getState().savedAfterWaiting).toBe(false);
    s.server.state.down = true;
    await s.engine.add(body(60));
    await s.engine.add(body(70));
    await settle();
    // Waiting on this phone, not sent: nothing to call "Saved" yet.
    expect(s.engine.getState().pending).toBe(2);
    expect(s.engine.getState().savedAfterWaiting).toBe(false);
    s.server.state.down = false;
    s.timers.fire();
    await settle();
    // Both waited, both went: true, for the whole queue, not just the first.
    expect(s.engine.getState().pending).toBe(0);
    expect(s.engine.getState().savedAfterWaiting).toBe(true);
    // The next one goes straight through, so the wait is over.
    await s.engine.add(body(80));
    await settle();
    expect(s.engine.getState().savedAfterWaiting).toBe(false);
  });

  it('a failed pull alone is no wait, and an old "Saved" does not come back after a blip', async () => {
    const s = setup();
    s.engine.start();
    await settle();
    // Nothing to send while the server is out of reach: no change waited.
    const again = () => s.events.document.dispatchEvent(new Event("visibilitychange"));
    s.server.state.down = true;
    again();
    await settle();
    expect(s.engine.getState().status).toBe("unreachable");
    s.server.state.down = false;
    await s.engine.add(body(30));
    await settle();
    expect(s.engine.getState().pending).toBe(0);
    expect(s.engine.getState().savedAfterWaiting).toBe(false);
    // A real wait gives "Saved"; a later blip with nothing to send takes it away for good.
    s.server.state.down = true;
    await s.engine.add(body(60));
    await settle();
    s.server.state.down = false;
    s.timers.fire();
    await settle();
    expect(s.engine.getState().savedAfterWaiting).toBe(true);
    s.server.state.down = true;
    again();
    await settle();
    expect(s.engine.getState().savedAfterWaiting).toBe(false);
    s.server.state.down = false;
    again();
    await settle();
    expect(s.engine.getState().status).toBe("saved");
    expect(s.engine.getState().savedAfterWaiting).toBe(false);
  });

  it("does not call a refused change saved, even after a wait", async () => {
    const s = setup();
    s.engine.start();
    await settle();
    s.server.state.down = true;
    await s.engine.add(body(60));
    await settle();
    s.server.state.down = false;
    s.timers.fire();
    await settle();
    expect(s.engine.getState().savedAfterWaiting).toBe(true);
    s.server.failNext.push("bad_request");
    const refused = await s.engine.add(body(90));
    await settle();
    expect(s.engine.getState().pending).toBe(0);
    expect(s.engine.getState().entries.find((e) => e.id === refused.id)?.notSaved).toBe(true);
    // The last change did not get through, so the sync line must not say "Saved".
    expect(s.engine.getState().savedAfterWaiting).toBe(false);
  });

  it("saves on the phone first, then sends, in order, one at a time", async () => {
    const s = setup();
    s.engine.start();
    await settle();
    s.server.requests.length = 0;
    const one = await s.engine.add(body(60));
    const two = await s.engine.add(body(120));
    // Saved here before anything reached the server.
    expect(
      s.engine
        .getState()
        .entries.map((e) => e.id)
        .sort(),
    ).toEqual([one.id, two.id].sort());
    await settle();
    const writes = s.server.requests.filter((r) => r.method !== "GET");
    expect(writes.map((r) => r.path)).toEqual([`/api/logs/${one.id}`, `/api/logs/${two.id}`]);
    expect(await s.store().pendingCount()).toBe(0);
    expect(s.engine.getState().status).toBe("saved");
    // The server's revs are now on the phone's copy.
    expect((await s.store().allEntries()).every((e) => e.rev !== null)).toBe(true);
  });

  it("holds one change per entry: a newer change replaces the older one waiting", async () => {
    const s = setup();
    s.engine.start();
    await settle();
    s.server.state.down = true;
    const entry = await s.engine.add(body(60));
    await settle();
    // The server cannot be reached. Delete it, put it back, delete it again: one change waits.
    await s.engine.remove(entry.id);
    await s.engine.restore(entry);
    await s.engine.remove(entry.id);
    expect(await s.store().pendingCount()).toBe(1);
    expect((await s.store().nextChange())?.op).toBe("delete");
    s.server.requests.length = 0;
    s.server.state.down = false;
    s.timers.fire();
    await settle();
    // Only the latest change went: a DELETE for an entry the server never had, which is done.
    expect(s.server.requests.filter((r) => r.method !== "GET")).toEqual([
      { method: "DELETE", path: `/api/logs/${entry.id}` },
    ]);
    expect(await s.store().pendingCount()).toBe(0);
    expect(await s.store().allEntries()).toEqual([]);
  });

  it("an edit is a PUT of the same ID, waits in the outbox offline, and keeps who logged it", async () => {
    const NANA = "0d3e5a10-0000-4000-8000-c00000000011";
    const KAI = "0d3e5a10-0000-4000-8000-c00000000012";
    // Kai is using this phone; the entry was logged by Nana on another phone.
    const s = setup({ caregiverId: KAI });
    const id = "0d3e5a10-0000-4000-8000-e00000000001";
    s.server.write({
      id,
      startedAt: START,
      durationSeconds: 330,
      deletedAt: null,
      caregiverId: NANA,
    });
    s.engine.start();
    await settle();
    s.server.state.down = true;
    const later = "2026-11-10T09:30:00.000Z";
    const edited = await s.engine.update(id, body(600, later));
    expect(edited).toMatchObject({ id, startedAt: later, durationSeconds: 600, caregiverId: NANA });
    // Saved here at once, still Nana's, and queued as a PUT.
    expect(s.engine.getState().entries).toMatchObject([
      { id, startedAt: later, durationSeconds: 600, caregiverId: NANA },
    ]);
    expect(await s.store().nextChange()).toMatchObject({
      id,
      op: "put",
      body: body(600, later),
      ifExists: true,
    });
    await settle();
    expect(await s.store().pendingCount()).toBe(1);
    s.server.requests.length = 0;
    s.server.state.down = false;
    s.timers.fire();
    await settle();
    // Sent as an edit: change it only if it is still there (ADR 0016).
    expect(s.server.requests.filter((r) => r.method !== "GET")).toEqual([
      { method: "PUT", path: `/api/logs/${id}`, body: body(600, later), ifMatch: "*" },
    ]);
    expect(await s.store().pendingCount()).toBe(0);
    expect(s.server.rows.get(id)).toMatchObject({ durationSeconds: 600, caregiverId: NANA });
    expect(s.engine.getState().entries).toMatchObject([{ id, caregiverId: NANA }]);
  });

  it("a refused edit in flight leaves a later queued edit to its own answer", async () => {
    const s = setup();
    s.engine.start();
    await settle();
    const entry = await s.engine.add(body(60));
    await settle();
    // Another phone deletes it; this phone has not pulled yet.
    const row = s.server.rows.get(entry.id);
    if (!row) throw new Error("no row");
    s.server.write({ ...row, deletedAt: "2026-11-10T12:00:00.000Z" });
    s.server.requests.length = 0;
    const releaseFirst = s.server.holdNext();
    await s.engine.update(entry.id, body(300));
    await settle();
    // The first edit is on its way; a second edit replaces its queued row and stays an edit.
    await s.engine.update(entry.id, body(900));
    expect(await s.store().nextChange()).toMatchObject({ body: body(900), ifExists: true });
    const releaseSecond = s.server.holdNext();
    releaseFirst();
    await settle();
    // The first 412 belongs to a change that is no longer the queued one: the entry stays, with
    // the second edit's values, and the second edit is sent.
    expect(s.engine.getState().entries).toMatchObject([{ id: entry.id, durationSeconds: 900 }]);
    expect(await s.store().pendingCount()).toBe(1);
    expect(s.server.requests.filter((r) => r.method === "PUT")).toEqual([
      { method: "PUT", path: `/api/logs/${entry.id}`, body: body(300), ifMatch: "*" },
      { method: "PUT", path: `/api/logs/${entry.id}`, body: body(900), ifMatch: "*" },
    ]);
    releaseSecond();
    await settle();
    // Its own 412 removes the entry here, and the server still has it deleted.
    expect(s.engine.getState().entries).toEqual([]);
    expect(await s.store().pendingCount()).toBe(0);
    expect(s.server.rows.get(entry.id)?.deletedAt).not.toBeNull();
  });

  it("an edit of an entry that is gone (deleted here) changes nothing", async () => {
    const s = setup();
    s.engine.start();
    await settle();
    s.server.state.down = true;
    const entry = await s.engine.add(body(60));
    await s.engine.remove(entry.id);
    expect(await s.engine.update(entry.id, body(120))).toBeUndefined();
    expect(
      await s.engine.update("0d3e5a10-0000-4000-8000-e000000000ff", body(120)),
    ).toBeUndefined();
    expect((await s.store().nextChange())?.op).toBe("delete");
    expect(s.engine.getState().entries).toEqual([]);
  });

  it("an edit of an entry whose first save is still queued is one plain PUT that creates it", async () => {
    const s = setup();
    s.engine.start();
    await settle();
    s.server.state.down = true;
    const entry = await s.engine.add(body(60));
    await settle();
    await s.engine.update(entry.id, body(900));
    // One change waits, and it is still the create: no If-Match, or the server would refuse it.
    expect(await s.store().pendingCount()).toBe(1);
    const queued = await s.store().nextChange();
    expect(queued).toMatchObject({ op: "put", body: body(900) });
    expect(queued).not.toHaveProperty("ifExists");
    s.server.requests.length = 0;
    s.server.state.down = false;
    s.timers.fire();
    await settle();
    expect(s.server.requests.filter((r) => r.method !== "GET")).toEqual([
      { method: "PUT", path: `/api/logs/${entry.id}`, body: body(900) },
    ]);
    expect(s.server.rows.get(entry.id)).toMatchObject({ durationSeconds: 900, deletedAt: null });
    expect(s.engine.getState().entries).toMatchObject([
      { id: entry.id, durationSeconds: 900, notSaved: false },
    ]);
  });

  it("an edit made while the first save is on its way ends with the server holding the edit", async () => {
    const s = setup();
    s.engine.start();
    await settle();
    s.server.requests.length = 0;
    // The first save reaches the server, but its answer is slow.
    const release = s.server.holdNext();
    const entry = await s.engine.add(body(60));
    await settle();
    expect(s.server.requests.filter((r) => r.method === "PUT")).toHaveLength(1);
    await s.engine.update(entry.id, body(900));
    // The queued row was replaced; it stays a plain PUT, since the server never confirmed it here.
    expect(await s.store().nextChange()).not.toHaveProperty("ifExists");
    release();
    await settle();
    // The slow answer (60 s) did not overwrite the edit here, and the edit was then sent.
    const puts = s.server.requests.filter((r) => r.method === "PUT");
    expect(puts).toEqual([
      { method: "PUT", path: `/api/logs/${entry.id}`, body: body(60) },
      { method: "PUT", path: `/api/logs/${entry.id}`, body: body(900) },
    ]);
    expect(s.server.rows.get(entry.id)).toMatchObject({ durationSeconds: 900, deletedAt: null });
    expect(await s.store().pendingCount()).toBe(0);
    expect(s.engine.getState().entries).toMatchObject([
      { id: entry.id, durationSeconds: 900, notSaved: false },
    ]);
    expect(s.engine.getState().entries[0]?.rev).toBe(s.server.rows.get(entry.id)?.rev);
  });

  it("editing a time marked not saved clears the mark and queues a new PUT that creates it", async () => {
    const s = setup();
    s.engine.start();
    await settle();
    s.server.failNext.push("bad_request");
    const entry = await s.engine.add(body(60));
    await settle();
    expect(s.engine.getState().entries[0]?.notSaved).toBe(true);
    expect(await s.store().pendingCount()).toBe(0);
    s.server.state.down = true;
    const edited = await s.engine.update(entry.id, body(900));
    expect(edited?.notSaved).toBe(false);
    expect(s.engine.getState().entries[0]).toMatchObject({ notSaved: false, durationSeconds: 900 });
    // The server never had it, so this is a plain PUT, not an edit.
    const queued = await s.store().nextChange();
    expect(queued).toMatchObject({ id: entry.id, op: "put", body: body(900) });
    expect(queued).not.toHaveProperty("ifExists");
    await settle();
    s.server.state.down = false;
    s.timers.fire();
    await settle();
    expect(s.server.rows.get(entry.id)).toMatchObject({ durationSeconds: 900 });
    expect(s.engine.getState().entries[0]).toMatchObject({ notSaved: false, durationSeconds: 900 });
  });

  it("an Undo still waiting to go stays a plain PUT when the time is then edited", async () => {
    const s = setup();
    s.engine.start();
    await settle();
    const entry = await s.engine.add(body(60));
    await settle();
    const before = s.server.rows.get(entry.id);
    if (!before) throw new Error("not on the server");
    s.server.write({ ...before, deletedAt: "2026-11-10T10:00:00.000Z" });
    s.server.state.down = true;
    // Deleted on the server (this phone did it, its answer was lost); this phone undoes, then edits.
    const removed = await s.engine.remove(entry.id);
    if (!removed) throw new Error("not on this phone");
    await s.engine.restore(removed);
    await s.engine.update(entry.id, body(900));
    expect(await s.store().nextChange()).not.toHaveProperty("ifExists");
    await settle();
    s.server.state.down = false;
    s.timers.fire();
    await settle();
    expect(s.server.rows.get(entry.id)).toMatchObject({ durationSeconds: 900, deletedAt: null });
    expect(s.engine.getState().entries).toMatchObject([{ id: entry.id, durationSeconds: 900 }]);
  });

  it("an edit of an entry another phone deleted is refused, and the entry goes from this phone too", async () => {
    const s = setup();
    s.engine.start();
    await settle();
    const entry = await s.engine.add(body(60));
    await settle();
    const stored = s.server.rows.get(entry.id);
    if (!stored) throw new Error("not on the server");
    // Another phone deletes it; this phone has not pulled yet, and edits it offline.
    const deleted = s.server.write({ ...stored, deletedAt: "2026-11-10T10:00:00.000Z" });
    s.server.state.down = true;
    await s.engine.update(entry.id, body(900));
    await settle();
    // A pull made meanwhile (the edit was saved while one ran) passes the delete's rev, but the
    // delete is held back because this phone's change is still waiting.
    await s.store().applyPull([deleted], deleted.rev);
    expect(s.engine.getState().entries).toHaveLength(1);
    s.server.requests.length = 0;
    s.server.state.down = false;
    s.timers.fire();
    await settle();
    expect(s.server.requests.filter((r) => r.method === "PUT")).toEqual([
      { method: "PUT", path: `/api/logs/${entry.id}`, body: body(900), ifMatch: "*" },
    ]);
    // The server kept it deleted, and this phone shows it gone: no ghost marked "not saved".
    expect(s.server.rows.get(entry.id)).toMatchObject({ durationSeconds: 60 });
    expect(s.server.rows.get(entry.id)?.deletedAt).not.toBeNull();
    expect(await s.store().pendingCount()).toBe(0);
    expect(await s.store().allEntries()).toEqual([]);
    expect(s.engine.getState().entries).toEqual([]);
    expect(s.timers.pending).toHaveLength(0);
    // And it stays gone after the next pull.
    s.events.document.dispatchEvent(new Event("visibilitychange"));
    await settle();
    expect(s.engine.getState().entries).toEqual([]);
  });

  it("a queued row from before the edit mark existed is sent as a plain PUT", async () => {
    const s = setup();
    s.engine.start();
    await settle();
    const entry = await s.engine.add(body(60));
    await settle();
    s.server.state.down = true;
    const confirmed = (await s.store().allEntries())[0];
    if (!confirmed) throw new Error("not on this phone");
    // An outbox row saved by an older build: a put with no ifExists.
    await s.store().saveChange(
      { ...confirmed, durationSeconds: 120 },
      {
        op: "put",
        body: body(120),
      },
    );
    s.server.requests.length = 0;
    s.server.state.down = false;
    expect(await s.engine.sendNow()).toBe(0);
    expect(s.server.requests.filter((r) => r.method === "PUT")).toEqual([
      { method: "PUT", path: `/api/logs/${entry.id}`, body: body(120) },
    ]);
  });

  it("retries with growing waits while the server cannot be reached, then sends", async () => {
    const s = setup();
    s.engine.start();
    await settle();
    s.server.failNext.push("network", "network", "internal_error", "rate_limited");
    await s.engine.add(body(60));
    await settle();
    expect(s.engine.getState().status).toBe("unreachable");
    const waits: number[] = [];
    for (let i = 0; i < 4; i += 1) {
      expect(s.timers.pending).toHaveLength(1);
      waits.push(s.timers.fire());
      await settle();
    }
    // 2 s, 4 s, 8 s, 16 s, each shortened by the same jitter (random() is 0.5 here).
    expect(waits).toEqual([2000, 4000, 8000, 16000].map((ms) => ms * 0.875));
    expect(await s.store().pendingCount()).toBe(0);
    expect(s.timers.pending).toHaveLength(0);
    expect(s.engine.getState().status).toBe("saved");
  });

  it("tries again at once when the browser says it is online, or the app comes back to the front", async () => {
    const s = setup({ online: false });
    s.engine.start();
    await settle();
    s.server.failNext.push("network", "network");
    await s.engine.add(body(60));
    await settle();
    // Offline: the change is safe here, and the screen says so.
    expect(s.engine.getState().status).toBe("local");
    s.setOnline(true);
    s.events.window.dispatchEvent(new Event("online"));
    await settle();
    expect(await s.store().pendingCount()).toBe(1);
    s.events.document.dispatchEvent(new Event("visibilitychange"));
    await settle();
    expect(await s.store().pendingCount()).toBe(0);
    expect(s.engine.getState().status).toBe("saved");
    // The waiting retry was cancelled, not left to fire later.
    expect(s.timers.pending).toHaveLength(0);
  });

  it("a change the server refuses for good (400) leaves the outbox and is marked not saved", async () => {
    const s = setup();
    s.engine.start();
    await settle();
    s.server.failNext.push("bad_request");
    const refused = await s.engine.add(body(60));
    const fine = await s.engine.add(body(90));
    await settle();
    expect(await s.store().pendingCount()).toBe(0);
    const entries = s.engine.getState().entries;
    expect(entries.find((e) => e.id === refused.id)?.notSaved).toBe(true);
    expect(entries.find((e) => e.id === fine.id)?.notSaved).toBe(false);
    // The next change was not held up by the refused one, and nothing is retried.
    expect(s.server.rows.has(fine.id)).toBe(true);
    expect(s.timers.pending).toHaveLength(0);
  });

  it("a 404 on a PUT (an ID owned by someone else) is dropped and marked the same way", async () => {
    const s = setup();
    s.engine.start();
    await settle();
    s.server.failNext.push("not_found");
    const entry = await s.engine.add(body(60));
    await settle();
    expect(s.engine.getState().entries.find((e) => e.id === entry.id)?.notSaved).toBe(true);
  });

  it("a 401 stops sending and hands over to the sign-out wipe", async () => {
    const s = setup();
    s.engine.start();
    await settle();
    s.server.failNext.push("unauthorized");
    await s.engine.add(body(60));
    await settle();
    expect(s.unauthorized()).toBe(1);
    expect(s.timers.pending).toHaveLength(0);
    s.server.requests.length = 0;
    s.events.window.dispatchEvent(new Event("online"));
    await settle();
    expect(s.server.requests).toEqual([]);
  });

  it("sendNow tries once and answers how many changes are still unsent", async () => {
    const s = setup();
    s.engine.start();
    await settle();
    s.server.failNext.push("network");
    await s.engine.add(body(60));
    await settle();
    s.server.failNext.push("network");
    expect(await s.engine.sendNow()).toBe(1);
    expect(await s.engine.sendNow()).toBe(0);
  });
});

describe("busy, for the update rule (src/update/)", () => {
  it("is busy while a change is being saved here and while it is being sent, and not after", async () => {
    const s = setup();
    s.engine.start();
    await settle();
    expect(s.engine.isBusy()).toBe(false);
    const adding = s.engine.add(body(60));
    // The IndexedDB write has started and not finished.
    expect(s.engine.isBusy()).toBe(true);
    await adding;
    // Saved here; the send to the server starts at once.
    expect(s.engine.isBusy()).toBe(true);
    await settle();
    expect(s.server.rows.size).toBe(1);
    expect(s.engine.isBusy()).toBe(false);
  });

  it("is not busy while it only waits to try again", async () => {
    const s = setup();
    s.engine.start();
    await settle();
    s.server.state.down = true;
    await s.engine.add(body(60));
    await settle();
    expect(s.timers.pending).toHaveLength(1);
    expect(s.engine.getState().pending).toBe(1);
    expect(s.engine.isBusy()).toBe(false);
  });
});

describe("pulling", () => {
  it("pulls on start, pages while there is more, and stores the last rev", async () => {
    const s = setup();
    s.server.setPageSize(2);
    for (let i = 0; i < 5; i += 1) {
      s.server.write({
        id: `10000000-0000-4000-8000-00000000000${String(i)}`,
        startedAt: START,
        durationSeconds: 60 + i,
        deletedAt: null,
      });
    }
    s.engine.start();
    await settle();
    expect(s.server.requests.map((r) => r.path)).toEqual([
      "/api/logs?since=0",
      "/api/logs?since=2",
      "/api/logs?since=4",
    ]);
    expect(s.engine.getState().entries).toHaveLength(5);
    expect(await s.store().lastRev()).toBe(5);
  });

  it("pulls again when the app comes back to the front, from the last rev", async () => {
    const s = setup();
    s.engine.start();
    await settle();
    s.server.write({
      id: "10000000-0000-4000-8000-000000000001",
      startedAt: START,
      durationSeconds: 60,
      deletedAt: null,
    });
    s.server.requests.length = 0;
    s.events.document.dispatchEvent(new Event("visibilitychange"));
    await settle();
    expect(s.server.requests.map((r) => r.path)).toEqual(["/api/logs?since=0"]);
    expect(s.engine.getState().entries).toHaveLength(1);
  });

  it("a server entry never overwrites a change here that is still waiting to be sent", async () => {
    const s = setup();
    s.engine.start();
    await settle();
    s.server.failNext.push("network");
    const mine = await s.engine.add(body(60));
    await settle();
    // Meanwhile another phone changed the same entry on the server.
    s.server.write({ id: mine.id, startedAt: START, durationSeconds: 999, deletedAt: null });
    await s
      .store()
      .applyPull(
        [{ ...mine, durationSeconds: 999, rev: 50, deletedAt: null, caregiverId: null }],
        50,
      );
    expect((await s.store().allEntries())[0]?.durationSeconds).toBe(60);
    // Then this phone's change reaches the server, and is the last write: it wins there too.
    s.timers.fire();
    await settle();
    expect(s.server.rows.get(mine.id)?.durationSeconds).toBe(60);
    expect(s.engine.getState().entries[0]?.durationSeconds).toBe(60);
  });

  it("an older server copy never replaces a newer one, and a server delete removes the entry", async () => {
    const s = setup();
    s.engine.start();
    await settle();
    const id = "10000000-0000-4000-8000-000000000009";
    const newer: LogEntry = {
      id,
      startedAt: START,
      durationSeconds: 300,
      rev: 10,
      deletedAt: null,
      caregiverId: null,
    };
    await s.store().applyPull([newer], 10);
    await s.store().applyPull([{ ...newer, durationSeconds: 100, rev: 9 }], 10);
    expect((await s.store().allEntries())[0]?.durationSeconds).toBe(300);
    await s.store().applyPull([{ ...newer, rev: 11, deletedAt: "2026-11-10T10:00:00.000Z" }], 11);
    expect(await s.store().allEntries()).toEqual([]);
    expect(await s.store().lastRev()).toBe(11);
  });

  it("a delete made on another phone reaches this one", async () => {
    const s = setup();
    s.engine.start();
    await settle();
    const entry = await s.engine.add(body(60));
    await settle();
    const stored = s.server.rows.get(entry.id);
    if (!stored) throw new Error("not on the server");
    s.server.write({ ...stored, deletedAt: "2026-11-10T10:00:00.000Z" });
    s.events.document.dispatchEvent(new Event("visibilitychange"));
    await settle();
    expect(s.engine.getState().entries).toEqual([]);
  });

  it("entries are shown newest first and deleted ones are hidden at once", async () => {
    const s = setup();
    s.engine.start();
    await settle();
    const early = await s.engine.add(body(60, "2026-11-10T08:00:00.000Z"));
    const late = await s.engine.add(body(60, "2026-11-10T11:00:00.000Z"));
    expect(s.engine.getState().entries.map((e) => e.id)).toEqual([late.id, early.id]);
    await s.engine.remove(late.id);
    expect(s.engine.getState().entries.map((e) => e.id)).toEqual([early.id]);
  });
});

describe("babies (ADR 0026)", () => {
  const FOX: BabyRead = {
    id: "0b000000-0000-4000-8000-000000000001",
    icon: "fox",
    color: "sage",
    hidden: false,
    createdAt: "2026-11-10T08:00:00.000Z",
  };
  const CAT: BabyRead = { ...FOX, id: "0b000000-0000-4000-8000-000000000002", icon: "cat" };
  const lastPut = (s: ReturnType<typeof setup>) =>
    s.server.requests.filter((r) => r.method === "PUT").at(-1);

  it("reads the babies before the times, keeps them on the phone, and shows them offline", async () => {
    const s = setup();
    s.server.babies.push(FOX);
    s.engine.start();
    await settle();
    expect(s.server.babyRequests).toEqual(["GET"]);
    expect(s.engine.getState().babies).toEqual([FOX]);
    // A new engine on the same phone, offline: the list is still there.
    s.engine.stop();
    const again = setup({ online: false });
    again.server.state.down = true;
    again.engine.start();
    await settle();
    expect(again.engine.getState().babies).toEqual([FOX]);
  });

  it("a server from before baby profiles (404) means no babies: a list kept here is dropped", async () => {
    const s = setup();
    s.server.babies.push(FOX);
    s.engine.start();
    await settle();
    expect(s.engine.getState().babies).toEqual([FOX]);
    s.server.write({ id: "00000000-0000-4000-8000-00000000aaaa", ...body(60), deletedAt: null });
    s.server.babiesFailNext.push("not_found");
    s.events.document.dispatchEvent(new Event("visibilitychange"));
    await settle();
    expect(s.engine.getState().babies).toEqual([]);
    // Not known, unlike a family whose last baby was deleted (an empty list).
    expect(s.engine.getState().babiesKnown).toBe(false);
    expect(s.engine.getState().entries).toHaveLength(1);
    expect(s.engine.getState().status).toBe("saved");
  });

  it("a family with no babies (an empty list) is known", async () => {
    const s = setup();
    s.engine.start();
    await settle();
    expect(s.engine.getState().babies).toEqual([]);
    expect(s.engine.getState().babiesKnown).toBe(true);
  });

  it("a babies answer this phone cannot read keeps the list it has and never stops the times", async () => {
    const s = setup();
    s.server.babies.push(FOX);
    s.engine.start();
    await settle();
    s.server.write({ id: "00000000-0000-4000-8000-00000000bbbb", ...body(60), deletedAt: null });
    s.server.babiesFailNext.push("unexpected");
    s.events.document.dispatchEvent(new Event("visibilitychange"));
    await settle();
    expect(s.engine.getState().babies).toEqual([FOX]);
    expect(s.engine.getState().entries).toHaveLength(1);
    expect(s.engine.getState().status).toBe("saved");
  });

  it("a sign-in that ended, on the babies read, stops the sync as for the times", async () => {
    const s = setup();
    s.server.babiesFailNext.push("unauthorized");
    s.engine.start();
    await settle();
    expect(s.unauthorized()).toBe(1);
  });

  it("a new time carries its baby; an edit sends the baby only when it changed", async () => {
    const s = setup();
    s.server.babies.push(FOX, CAT);
    s.engine.start();
    await settle();
    const added = await s.engine.add({ ...body(60), babyId: FOX.id });
    await settle();
    expect(added.babyId).toBe(FOX.id);
    expect(s.server.rows.get(added.id)?.babyId).toBe(FOX.id);
    // Minutes only: no babyId in the request, and the server keeps the baby.
    await s.engine.update(added.id, body(90));
    await settle();
    const minutes = lastPut(s);
    expect(minutes?.body).toEqual(body(90));
    expect(s.server.rows.get(added.id)?.babyId).toBe(FOX.id);
    // The baby changes: it is sent.
    await s.engine.update(added.id, { ...body(90), babyId: CAT.id });
    await settle();
    expect(lastPut(s)?.body).toEqual({ ...body(90), babyId: CAT.id });
    expect(s.engine.getState().entries[0]?.babyId).toBe(CAT.id);
  });

  it("offline, a change of baby then a change of minutes still sends the baby", async () => {
    const s = setup();
    s.engine.start();
    await settle();
    const added = await s.engine.add(body(60));
    await settle();
    s.server.state.down = true;
    await s.engine.update(added.id, { ...body(60), babyId: FOX.id });
    await s.engine.update(added.id, body(120));
    await settle();
    s.server.state.down = false;
    s.timers.fire();
    await settle();
    expect(s.server.rows.get(added.id)).toMatchObject({ durationSeconds: 120, babyId: FOX.id });
  });

  it("clearing the baby before the server confirmed the entry reaches the server (offline)", async () => {
    const s = setup();
    s.engine.start();
    await settle();
    s.server.state.down = true;
    const added = await s.engine.add({ ...body(60), babyId: FOX.id });
    await s.engine.update(added.id, { ...body(60), babyId: null });
    await settle();
    s.server.state.down = false;
    s.timers.fire();
    await settle();
    expect(s.server.rows.get(added.id)?.babyId).toBeNull();
    expect(s.engine.getState().entries[0]?.babyId).toBeNull();
  });

  it("clearing the baby while the first save is on its way reaches the server too", async () => {
    const s = setup();
    s.engine.start();
    await settle();
    const release = s.server.holdNext();
    const added = await s.engine.add({ ...body(60), babyId: FOX.id });
    await s.engine.update(added.id, { ...body(60), babyId: null });
    release();
    await settle();
    expect(s.server.rows.get(added.id)?.babyId).toBeNull();
    expect(s.engine.getState().entries[0]?.babyId).toBeNull();
  });

  it("a time saved with no baby sends no babyId at all, as before babies", async () => {
    const s = setup();
    s.engine.start();
    await settle();
    const added = await s.engine.add(body(60));
    await s.engine.update(added.id, body(70));
    await settle();
    for (const r of s.server.requests.filter((x) => x.method === "PUT")) {
      expect(r.body).not.toHaveProperty("babyId");
    }
  });

  it("clear the baby, delete the time, Undo, all offline: the clear still reaches the server", async () => {
    const s = setup();
    s.server.babies.push(FOX);
    s.engine.start();
    await settle();
    const added = await s.engine.add({ ...body(60), babyId: FOX.id });
    await settle();
    expect(s.server.rows.get(added.id)?.babyId).toBe(FOX.id);
    s.server.state.down = true;
    const cleared = await s.engine.update(added.id, { ...body(60), babyId: null });
    if (!cleared) throw new Error("not changed");
    const gone = await s.engine.remove(added.id);
    if (!gone) throw new Error("not removed");
    await s.engine.restore(gone);
    await settle();
    s.server.state.down = false;
    s.timers.fire();
    await settle();
    expect(s.server.rows.get(added.id)?.babyId).toBeNull();
    expect(s.engine.getState().entries[0]?.babyId).toBeNull();
  });

  it("reads a baby from a newer icon set into the state instead of refusing the list", async () => {
    const s = setup();
    const otter = { ...FOX, id: "0b000000-0000-4000-8000-000000000003", icon: "otter" };
    s.server.babies.push(FOX, otter);
    s.engine.start();
    await settle();
    expect(s.engine.getState().babies.map((b) => b.icon)).toEqual(["fox", "otter"]);
  });

  it("an edit before the server confirmed the entry, and an undo, carry the baby", async () => {
    const s = setup();
    s.engine.start();
    await settle();
    s.server.state.down = true;
    const added = await s.engine.add({ ...body(60), babyId: FOX.id });
    await s.engine.update(added.id, body(75));
    await settle();
    s.server.state.down = false;
    s.timers.fire();
    await settle();
    expect(s.server.rows.get(added.id)).toMatchObject({ durationSeconds: 75, babyId: FOX.id });
    const gone = await s.engine.remove(added.id);
    await settle();
    if (!gone) throw new Error("not removed");
    await s.engine.restore(gone);
    await settle();
    expect(lastPut(s)?.body).toMatchObject({ babyId: FOX.id });
  });

  it("setBabies keeps a list a baby route answered, then syncs", async () => {
    const s = setup();
    s.engine.start();
    await settle();
    await s.engine.setBabies([FOX]);
    expect(s.engine.getState().babies).toEqual([FOX]);
    await settle();
    // The sync it starts reads the server's list again.
    expect(s.server.babyRequests.length).toBeGreaterThanOrEqual(2);
  });
});

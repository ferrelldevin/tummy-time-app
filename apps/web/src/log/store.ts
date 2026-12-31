import { openDB, type DBSchema, type IDBPDatabase } from "idb";
import type { BabyRead, LogEntry, PutLogBody } from "@tummy/shared";
import { LOCAL_DB_NAME } from "./local-data";

/**
 * This phone's copy of the log, in IndexedDB (docs/data-map.md, "On the phone"). Three stores,
 * nothing else, and nothing in localStorage or sessionStorage:
 * - entries: this account's tummy times, as last seen here.
 * - outbox:  changes made here that the server has not taken yet. At most one per entry ID.
 * - meta:    the last rev seen from the server, and the family's babies as last seen (ADR 0026).
 *            The babies sit here, not in a store of their own, so the database version does not
 *            go up: an older build cannot open a newer database, which would break a rollback.
 *
 * Every change is written to `entries` and `outbox` in one IndexedDB transaction, so a change
 * is never saved without being queued, or queued without being saved.
 */

/** One tummy time on this phone. */
export interface LocalEntry {
  id: string;
  startedAt: string;
  durationSeconds: number;
  /** Set when deleted here and not yet confirmed. Server deletes remove the entry instead. */
  deletedAt: string | null;
  /** The server's rev for this entry, or null when the server has never confirmed it. */
  rev: number | null;
  /** The server refused this change for good (400 or 404), so the screen says it was not saved. */
  notSaved: boolean;
  /**
   * Who logged it (ADR 0015), as the server said, or this phone's caregiver until the server
   * confirms it. Null when not known; missing on entries stored before ADR 0015.
   */
  caregiverId?: string | null;
  /**
   * Which baby it was for (ADR 0026), or null for none. Missing on entries stored before baby
   * profiles, which reads the same as null.
   */
  babyId?: string | null;
}

/**
 * A save. `ifExists` (ADR 0016) marks an edit of an entry the server already has: it is sent with
 * If-Match: *, so the server changes the entry only if it still exists and is not deleted. A save
 * without it (a new entry, or Undo) creates the entry or brings it back. Rows queued before this
 * mark existed have no `ifExists`, and are sent as they always were: without the condition.
 */
export interface PutChange {
  op: "put";
  body: PutLogBody;
  ifExists?: true;
}

export type OutboxChange =
  ({ id: string; seq: number } & PutChange) | { id: string; seq: number; op: "delete" };

/** A change as the caller gives it. The store numbers it. */
export type NewChange = PutChange | { op: "delete" };

interface LogDb extends DBSchema {
  entries: { key: string; value: LocalEntry };
  outbox: { key: string; value: OutboxChange; indexes: { bySeq: number } };
  meta: { key: "lastRev"; value: number } | { key: "babies"; value: BabyRead[] };
}

export interface LogStore {
  allEntries(): Promise<LocalEntry[]>;
  pendingCount(): Promise<number>;
  lastRev(): Promise<number>;
  /** The family's babies as last read from the server (ADR 0026). Empty before the first read. */
  babies(): Promise<BabyRead[]>;
  saveBabies(babies: BabyRead[]): Promise<void>;
  /** Whether a babies list was ever kept here (read from the server at least once). */
  babiesKnown(): Promise<boolean>;
  /**
   * Drops the kept list, so the babies are not known again: a server from before baby profiles.
   * Not the same as a family with no babies (an empty list), whose deleted babies' answers go.
   */
  forgetBabies(): Promise<void>;
  /**
   * Saves the entry and queues the change, replacing any older queued change for the same ID.
   * An edit (`ifExists`) that replaces a queued save WITHOUT the condition (the entry's first
   * save, or an Undo, not yet taken by the server, or on its way there now) is queued without it
   * too: the server may not have the entry yet, and the queued save was going to create it or
   * bring it back.
   */
  saveChange(entry: LocalEntry, change: NewChange): Promise<void>;
  /** The oldest queued change, or undefined when the outbox is empty. */
  nextChange(): Promise<OutboxChange | undefined>;
  /**
   * The server took `change`. Removes it from the outbox, and stores the server's copy (or
   * removes the entry, for `null`), unless a newer change for the same ID was queued meanwhile.
   */
  changeSent(change: OutboxChange, stored: LogEntry | null): Promise<void>;
  /** The server refused `change` for good. Removes it and marks the entry as not saved. */
  changeRefused(change: OutboxChange): Promise<void>;
  /**
   * Applies one page of server changes, in rev order, and records `latestRev`. A server entry
   * never replaces an entry that still has a change waiting in the outbox, nor a newer copy.
   */
  applyPull(entries: LogEntry[], latestRev: number): Promise<void>;
  close(): void;
}

function fromServer(entry: LogEntry): LocalEntry {
  return {
    id: entry.id,
    startedAt: entry.startedAt,
    durationSeconds: entry.durationSeconds,
    deletedAt: entry.deletedAt,
    rev: entry.rev,
    notSaved: false,
    caregiverId: entry.caregiverId,
    babyId: entry.babyId ?? null,
  };
}

/** Opens (or creates) the database. `onClosed` runs if another tab deletes or upgrades it. */
export async function openLogStore(onClosed: () => void): Promise<LogStore> {
  const db: IDBPDatabase<LogDb> = await openDB<LogDb>(LOCAL_DB_NAME, 1, {
    upgrade(database) {
      database.createObjectStore("entries", { keyPath: "id" });
      const outbox = database.createObjectStore("outbox", { keyPath: "id" });
      outbox.createIndex("bySeq", "seq", { unique: true });
      database.createObjectStore("meta");
    },
    // Another tab (or this one) is deleting the database at sign-out: let go at once, so the
    // delete is not blocked and nothing here writes to it again.
    blocking() {
      db.close();
      onClosed();
    },
    terminated() {
      onClosed();
    },
  });

  return {
    allEntries: () => db.getAll("entries"),
    pendingCount: () => db.count("outbox"),
    async lastRev() {
      return ((await db.get("meta", "lastRev")) as number | undefined) ?? 0;
    },
    async babies() {
      return ((await db.get("meta", "babies")) as BabyRead[] | undefined) ?? [];
    },
    async saveBabies(babies) {
      await db.put("meta", babies, "babies");
    },
    async babiesKnown() {
      return (await db.get("meta", "babies")) !== undefined;
    },
    async forgetBabies() {
      await db.delete("meta", "babies");
    },

    async saveChange(entry, change) {
      const tx = db.transaction(["entries", "outbox"], "readwrite");
      const outbox = tx.objectStore("outbox");
      const last = await outbox.index("bySeq").openCursor(null, "prev");
      const seq = (last?.value.seq ?? 0) + 1;
      const queued = await outbox.get(entry.id);
      let next = change;
      if (change.op === "put" && change.ifExists && queued?.op === "put" && !queued.ifExists) {
        // Still the create (or Undo) the server has not confirmed: keep it unconditional.
        next = { op: "put", body: change.body };
      }
      if (
        next.op === "put" &&
        queued?.op === "put" &&
        queued.body.babyId !== undefined &&
        next.body.babyId === undefined
      ) {
        // An edit of the minutes replaces a queued change of the baby: keep the baby, or it
        // would never reach the server (ADR 0026: a missing babyId means "leave it").
        next = { ...next, body: { ...next.body, babyId: queued.body.babyId } };
      }
      // The entry first, then the queued change, in the same transaction.
      await tx.objectStore("entries").put(entry);
      await outbox.put({ ...next, id: entry.id, seq });
      await tx.done;
    },

    async nextChange() {
      const cursor = await db.transaction("outbox").store.index("bySeq").openCursor();
      return cursor?.value;
    },

    async changeSent(change, stored) {
      const tx = db.transaction(["entries", "outbox"], "readwrite");
      const outbox = tx.objectStore("outbox");
      const queued = await outbox.get(change.id);
      if (queued?.seq === change.seq) {
        await outbox.delete(change.id);
        const entries = tx.objectStore("entries");
        // The server's copy, unless the change was a delete (then the entry is gone here too).
        if (stored !== null && stored.deletedAt === null) {
          await entries.put(fromServer(stored));
        } else {
          await entries.delete(change.id);
        }
      }
      await tx.done;
    },

    async changeRefused(change) {
      const tx = db.transaction(["entries", "outbox"], "readwrite");
      const outbox = tx.objectStore("outbox");
      const queued = await outbox.get(change.id);
      if (queued?.seq === change.seq) {
        await outbox.delete(change.id);
        const entries = tx.objectStore("entries");
        const local = await entries.get(change.id);
        if (local) {
          await entries.put({ ...local, notSaved: true });
        }
      }
      await tx.done;
    },

    async applyPull(serverEntries, latestRev) {
      const tx = db.transaction(["entries", "outbox", "meta"], "readwrite");
      const entries = tx.objectStore("entries");
      const outbox = tx.objectStore("outbox");
      for (const incoming of serverEntries) {
        // A change made here and not sent yet wins over what the server had before it.
        if ((await outbox.count(incoming.id)) > 0) continue;
        const local = await entries.get(incoming.id);
        if (local?.rev != null && local.rev >= incoming.rev) continue;
        if (incoming.deletedAt !== null) {
          await entries.delete(incoming.id);
        } else {
          await entries.put(fromServer(incoming));
        }
      }
      const meta = tx.objectStore("meta");
      const seen = ((await meta.get("lastRev")) as number | undefined) ?? 0;
      await meta.put(Math.max(seen, latestRev), "lastRev");
      await tx.done;
    },

    close: () => {
      db.close();
    },
  };
}

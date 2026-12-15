import type { StudyEventWire } from "@tummy/shared";
import { STORAGE } from "../storage-names";

/**
 * The research event outbox (Block 10, ADR 0012, docs/data-map.md "IndexedDB tummy-study").
 *
 * Its own IndexedDB database, apart from the log's, so wiping one never touches the other and
 * a phone where the study is off never has this database at all: it is opened only by add(),
 * which recordEvent() calls only while the study is on and a participant has consented.
 */

export const STUDY_DB_NAME = STORAGE.study;
const STORE = "events";

export interface StudyOutbox {
  add(event: StudyEventWire): Promise<void>;
  /** Up to `limit` events, oldest first. Does not open the database if it does not exist. */
  peek(limit: number): Promise<StudyEventWire[]>;
  remove(ids: string[]): Promise<void>;
  /** Deletes the whole database. */
  wipe(): Promise<void>;
}

interface Stored {
  seq: number;
  event: StudyEventWire;
}

function request<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => {
      resolve(req.result);
    };
    req.onerror = () => {
      reject(req.error ?? new Error("IndexedDB request failed"));
    };
  });
}

export function indexedDbOutbox(
  factory: () => IDBFactory | undefined = () => globalThis.indexedDB,
): StudyOutbox {
  let opening: Promise<IDBDatabase> | null = null;
  let seq = Date.now();

  const open = (): Promise<IDBDatabase> => {
    const idb = factory();
    if (!idb) return Promise.reject(new Error("no IndexedDB"));
    opening ??= new Promise((resolve, reject) => {
      const req = idb.open(STUDY_DB_NAME, 1);
      req.onupgradeneeded = () => {
        req.result.createObjectStore(STORE, { keyPath: "event.id" }).createIndex("seq", "seq");
      };
      req.onsuccess = () => {
        const db = req.result;
        // Another tab deleting the database: let it, and open again next time.
        db.onversionchange = () => {
          db.close();
          opening = null;
        };
        resolve(db);
      };
      req.onerror = () => {
        opening = null;
        reject(req.error ?? new Error("Could not open the study outbox."));
      };
    });
    return opening;
  };

  const exists = async (): Promise<boolean> => {
    if (opening) return true;
    const idb = factory();
    if (!idb || typeof idb.databases !== "function") return false;
    return (await idb.databases()).some((d) => d.name === STUDY_DB_NAME);
  };

  return {
    async add(event) {
      const db = await open();
      seq += 1;
      const tx = db.transaction(STORE, "readwrite");
      await request(tx.objectStore(STORE).put({ seq, event } satisfies Stored));
    },

    async peek(limit) {
      if (!(await exists())) return [];
      const db = await open();
      const tx = db.transaction(STORE, "readonly");
      const rows = await request(
        tx.objectStore(STORE).index("seq").getAll(null, limit) as IDBRequest<Stored[]>,
      );
      return rows.map((r) => r.event);
    },

    async remove(ids) {
      if (ids.length === 0 || !(await exists())) return;
      const db = await open();
      const tx = db.transaction(STORE, "readwrite");
      const store = tx.objectStore(STORE);
      await Promise.all(ids.map((id) => request(store.delete(id))));
    },

    async wipe() {
      const idb = factory();
      if (!idb) return;
      if (opening) {
        try {
          (await opening).close();
        } catch {
          // It never opened. Nothing to close.
        }
        opening = null;
      }
      await new Promise<void>((resolve, reject) => {
        const req = idb.deleteDatabase(STUDY_DB_NAME);
        req.onsuccess = () => {
          resolve();
        };
        req.onerror = () => {
          reject(req.error ?? new Error("Could not delete the study outbox."));
        };
      });
    },
  };
}

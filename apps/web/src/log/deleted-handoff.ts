import type { LocalEntry } from "./store";

/**
 * A time deleted on its own screen, handed to the log so the log can offer Undo. Kept in this
 * page's memory only, never in the browser history or storage: a deleted time must not outlive the
 * sign-out that wipes this phone's copy (threat model #13). Taken once, so a second visit to the
 * log does not offer the same Undo again. Sign-out clears it (local-data.ts, wipeLocalData).
 */
let deleted: LocalEntry | null = null;

export function handOverDeleted(entry: LocalEntry): void {
  deleted = entry;
}

export function takeDeleted(): LocalEntry | null {
  const entry = deleted;
  deleted = null;
  return entry;
}

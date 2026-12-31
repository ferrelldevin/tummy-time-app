import type { LocalEntry } from "./store";

/**
 * A time deleted on its own screen, handed to the log so the log can offer Undo. Kept in this
 * page's memory only, never in the browser history or storage: a deleted time must not outlive the
 * sign-out that wipes this phone's copy (threat model #13). Taken once, so a second visit to the
 * log does not offer the same Undo again. Sign-out clears it (local-data.ts, wipeLocalData).
 */
let deleted: { entry: LocalEntry; at: number } | null = null;

/** The log appears right after the delete; a hand-over older than this was never taken. */
export const HANDOFF_MS = 10_000;

export function handOverDeleted(entry: LocalEntry, now = Date.now()): void {
  deleted = { entry, at: now };
}

/** The deleted time, once, if it was handed over just now; else nothing. */
export function takeDeleted(now = Date.now()): LocalEntry | null {
  const handed = deleted;
  deleted = null;
  return handed && now - handed.at <= HANDOFF_MS ? handed.entry : null;
}

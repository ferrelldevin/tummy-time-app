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

let saved: { id: string; at: number } | null = null;

/**
 * "Change a time" saved and went back one step to the time's own screen (so the history holds no
 * second copy of that screen); the time's screen then says "Saved your change." Memory only, like
 * the deleted time, and taken once for that time.
 */
export function handOverSaved(id: string, now = Date.now()): void {
  saved = { id, at: now };
}

export function takeSaved(id: string, now = Date.now()): boolean {
  const handed = saved;
  // Taken or not, a hand-over is used once: one for another time is stale.
  saved = null;
  if (handed?.id !== id) return false;
  return now - handed.at <= HANDOFF_MS;
}

/** Sign-out: forget a hand-over that was never taken. */
export function clearSaved(): void {
  saved = null;
}

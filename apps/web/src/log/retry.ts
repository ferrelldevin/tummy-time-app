/**
 * How long to wait before trying the server again. Shared by the sync engine (engine.ts) and the
 * session layer (src/session.tsx), which re-asks GET /api/me when it could not tell whether this
 * phone is still signed in. Kept out of engine.ts so the session layer can use it without
 * loading the log code, which loads only once someone is signed in.
 */

export const FIRST_RETRY_MS = 2000;
export const MAX_RETRY_MS = 5 * 60 * 1000;
/** A request that has not answered after this long counts as "can't reach the server". */
export const REQUEST_TIMEOUT_MS = 20_000;

/**
 * The wait before retry number `failures` (1, 2, 3 ...): 2 s doubled each time, capped at
 * 5 minutes, then shortened by up to a quarter at random. Never longer than the cap.
 */
export function retryDelay(failures: number, random: () => number): number {
  const base = Math.min(MAX_RETRY_MS, FIRST_RETRY_MS * 2 ** Math.min(failures - 1, 30));
  return Math.round(base * (0.75 + 0.25 * random()));
}

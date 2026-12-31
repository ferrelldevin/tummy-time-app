/**
 * Where a time's own screen goes back to: the log as it was left, with its "Show times for"
 * choice (?show=). Carried in the router's state from the log's row link, through Change a time
 * and its save, so a Delete or "Back to the log" lands on the same view (review of the Dec 31
 * sheet fixes). Only a log address is accepted, so state from anywhere else can never send the
 * person to another screen.
 */
export interface ReturnToLog {
  /** The log's address when the time was opened, such as "/log?show=everyone". */
  from: string;
  /** True only while this screen is the next history entry after that log (one Back reaches it). */
  direct?: boolean;
}

const LOG_ADDRESS = /^\/log(\?show=[A-Za-z0-9-]{1,64})?$/;

export function returnToLog(state: unknown): ReturnToLog | null {
  if (typeof state !== "object" || state === null) return null;
  const { from, direct } = state as { from?: unknown; direct?: unknown };
  if (typeof from !== "string" || !LOG_ADDRESS.test(from)) return null;
  return { from, direct: direct === true };
}

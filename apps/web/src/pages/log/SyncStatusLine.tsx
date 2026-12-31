import type { SyncState } from "../../log/engine";
import { en } from "../../strings/en";

/**
 * The sync state in plain words, only when it tells a parent something. "Saved on this phone"
 * (a change waits to go) and "Can't reach the server" always show. "Saved" shows only for a time
 * that had to wait (offline, or the server out of reach) and has now gone through: a time saved
 * straight away already has its own message, and on an empty log a bare "Saved" says nothing true
 * or useful (Dec 31 reviews).
 *
 * A polite live region that is always in the page: a screen reader says the words when they
 * change, after what it is reading now. Retries do not change the words, so they are not
 * announced again and again. For tests: data-ready marks that this phone's copy has been read,
 * and data-pending how many changes still wait to go.
 */
export function SyncStatusLine({
  state,
  showSaved = true,
  inline = false,
}: {
  state: SyncState;
  /** False where something else already says the time was saved (the timer's own message). */
  showSaved?: boolean;
  /** Beside a heading, holding no room of its own when it has nothing to say. */
  inline?: boolean;
}) {
  const words =
    !state.ready || (state.status === "saved" && (!state.savedAfterWaiting || !showSaved))
      ? ""
      : en.log.sync[state.status];
  return (
    <p
      role="status"
      className={inline ? "sync-status sync-status--inline" : "sync-status"}
      data-ready={state.ready ? "true" : undefined}
      data-pending={state.ready ? String(state.pending) : undefined}
    >
      {words}
    </p>
  );
}

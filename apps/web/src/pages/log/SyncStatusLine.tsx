import type { SyncState } from "../../log/engine";
import { en } from "../../strings/en";

/**
 * The sync state in plain words, only when it tells a parent something. "Saved on this phone"
 * (a change waits to go) and "Can't reach the server" always show. "Saved" shows only once a
 * change made on this phone has gone through since the log was opened: on an empty log, or under
 * a timer that has saved nothing yet, a bare "Saved" says nothing true or useful (Dec 31 review).
 *
 * A polite live region that is always in the page: a screen reader says the words when they
 * change, after what it is reading now. Retries do not change the words, so they are not
 * announced again and again. data-ready marks that this phone's copy has been read, for tests.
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
    !state.ready || (state.status === "saved" && (!state.sentThisVisit || !showSaved))
      ? ""
      : en.log.sync[state.status];
  return (
    <p
      role="status"
      className={inline ? "sync-status sync-status--inline" : "sync-status"}
      data-ready={state.ready ? "true" : undefined}
    >
      {words}
    </p>
  );
}

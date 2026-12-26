import { useEffect, useState, useSyncExternalStore } from "react";
import type { LogSync, SyncState } from "./engine";
import { onNewLogSync, startLogSync } from "./local-data";

const NOT_READY: SyncState = {
  ready: false,
  storeFailed: false,
  entries: [],
  pending: 0,
  status: "saved",
};
const noSubscribe = () => () => undefined;

/**
 * The running sync engine and its state, for the log screens. `failed`: the log code could not
 * load, or this phone's copy of the log could not open. Either way the screens show an error in
 * place of "Loading".
 */
export function useLogSync(): { sync: LogSync | null; state: SyncState; failed: boolean } {
  const [sync, setSync] = useState<LogSync | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let live = true;
    const load = () => {
      startLogSync().then(
        (engine) => {
          if (live) setSync(engine);
        },
        () => {
          if (live) setFailed(true);
        },
      );
    };
    load();
    // After a 401 that /api/me did not confirm, sync starts again with a new engine: follow it,
    // so these screens never keep showing (or saving to) the one that stopped.
    const off = onNewLogSync(load);
    return () => {
      live = false;
      off();
    };
  }, []);
  const state = useSyncExternalStore(sync ? sync.subscribe : noSubscribe, () =>
    sync ? sync.getState() : NOT_READY,
  );
  return { sync, state, failed: failed || state.storeFailed };
}

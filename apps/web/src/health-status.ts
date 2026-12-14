import { useEffect, useState } from "react";
import { checkHealth } from "./health";

export type ServerState = "checking" | "reachable" | "unreachable";

/**
 * Asks the API whether it is reachable: once when the screen opens, and again each time the
 * phone gets its connection back, so an answer from while it was offline does not stay.
 */
export function useServerStatus(): ServerState {
  const [server, setServer] = useState<ServerState>("checking");
  useEffect(() => {
    let controller = new AbortController();
    const check = () => {
      controller.abort();
      controller = new AbortController();
      const { signal } = controller;
      void checkHealth(signal).then((ok) => {
        if (!signal.aborted) {
          setServer(ok ? "reachable" : "unreachable");
        }
      });
    };
    const onOnline = () => {
      setServer("checking");
      check();
    };
    check();
    window.addEventListener("online", onOnline);
    return () => {
      window.removeEventListener("online", onOnline);
      controller.abort();
    };
  }, []);
  return server;
}

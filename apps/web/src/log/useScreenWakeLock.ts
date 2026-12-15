import { useEffect, useSyncExternalStore } from "react";
import { timer } from "./timer";

/**
 * Keeps the screen on while `active` is true (the tummy-time timer is running), so a caregiver
 * watching the clock with the baby on their tummy does not see the phone go dark.
 *
 * The browser drops the lock on its own when the app is hidden (another app, the phone locked),
 * so it is asked for again when the app is visible again. Where the Screen Wake Lock API is
 * missing (older iPhones) or the request is refused (low battery, a browser setting), nothing
 * happens and nothing is shown: the timer works the same, the screen just may dim.
 */
export function useScreenWakeLock(active: boolean): void {
  useEffect(() => {
    if (!active || !("wakeLock" in navigator)) return;
    const { wakeLock } = navigator;
    let lock: WakeLockSentinel | null = null;
    let asking = false;
    let done = false;

    const ask = () => {
      if (done || asking || document.visibilityState !== "visible") return;
      if (lock && !lock.released) return;
      asking = true;
      wakeLock.request("screen").then(
        (sentinel) => {
          asking = false;
          if (done) {
            void sentinel.release().catch(() => undefined);
          } else {
            lock = sentinel;
          }
        },
        () => {
          // Refused or not allowed here: skip it quietly.
          asking = false;
        },
      );
    };
    const onVisibility = () => {
      if (document.visibilityState === "visible") ask();
    };

    ask();
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      done = true;
      document.removeEventListener("visibilitychange", onVisibility);
      if (lock && !lock.released) void lock.release().catch(() => undefined);
      lock = null;
    };
  }, [active]);
}

/**
 * Keeps the screen on for as long as the tummy-time timer runs, whichever screen is open. Mounted
 * once at the top of the app (App.tsx). The lock used to live in the timer screen, so opening the
 * crying coach mid-session let the phone go dark while the timer was still running.
 */
export function KeepScreenOnWhileTiming(): null {
  useScreenWakeLock(useSyncExternalStore(timer.subscribe, timer.isRunning));
  return null;
}

import { useCallback, useRef } from "react";
import type { SyntheticEvent } from "react";

/**
 * Runs a form's submit work one at a time. A second submit while the first is still working
 * (a fast double Enter, a double tap) is dropped, so a sign-in or a save is never sent twice.
 *
 * Why not rely on the button: a busy Button is only aria-disabled (it must keep focus, see
 * components/Button.tsx), and it can stop only the browser's click on it. Pressing Enter in a
 * field submits the form through that click in today's browsers, but that is browser behaviour,
 * not ours. This guard sits on the form itself and uses a ref, which changes at once, unlike
 * state, which a second event fired before React re-renders would still read as "not busy".
 *
 * Use: `const submitOnce = useSubmitOnce();` then
 * `<form onSubmit={(e) => { submitOnce(e, submit); }}>`, where `submit` is async.
 * The form's default action is always stopped, the dropped submit included.
 */
export function useSubmitOnce() {
  const running = useRef(false);
  return useCallback((event: SyntheticEvent, work: () => Promise<void>) => {
    event.preventDefault();
    if (running.current) return;
    running.current = true;
    void (async () => {
      try {
        await work();
      } finally {
        running.current = false;
      }
    })();
  }, []);
}

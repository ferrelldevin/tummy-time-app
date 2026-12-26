import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type { ReactNode } from "react";
import { meResponseSchema } from "@tummy/shared";
import type { FamilyRole, MeResponse } from "@tummy/shared";
import { apiCall } from "./api";
import { MAX_RETRY_MS, REQUEST_TIMEOUT_MS, retryDelay } from "./log/retry";
import { timer } from "./log/timer";
import { planStore } from "./plan/store";
import {
  localDataExists,
  setUnauthorizedHandler,
  setCurrentCaregiver,
  startLogSync,
  stopLogSync,
  wipeLocalData,
} from "./log/local-data";

/**
 * Whether this phone is signed in, learned from GET /api/me. Held in memory only: nothing about
 * the session is written to localStorage, sessionStorage, IndexedDB or a readable cookie. The
 * session cookie itself is HttpOnly, so no script on the page can read it.
 *
 * It also starts and ends this phone's copy of the log (src/log/local-data.ts): sync starts once
 * the server says this phone is signed in, and the copy is deleted the moment it is not, for any
 * reason: signed out here, signed out everywhere, account deleted, or the server saying 401
 * (threat model #13).
 *
 * A 401 TO A SYNC REQUEST IS CHECKED FIRST. It can mean the session ended, or only that the
 * cookie it carried was replaced while it was on its way (adding an owner ends the old token and
 * sets a new one, ADR 0014). So before anything is deleted, GET /api/me is asked:
 * - 200: still signed in with the new cookie. Nothing is deleted, unsent changes included, and
 *   sync starts again.
 * - 401: the session really ended. Signed out ("ended") and the copy deleted, as before.
 * - no answer within 20 s, no network, or an error: nothing is deleted yet. It is asked again
 *   on a timer that waits longer each time (about 8 s, 16 s, 32 s ... up to 5 minutes), and at
 *   once when the phone is back online or the app comes back to the front. So a phone left open
 *   and online still learns, soon, that a session really ended. The timer stops when an answer
 *   comes, on sign-out and when the app closes.
 * - If a second 401 comes soon after /api/me said 200 (the server disagreeing with itself), the
 *   new sync engine starts only after a wait that grows the same way, so the phone can never
 *   ask the server in a tight loop.
 *
 * OPENED WITH NO SIGNAL (Block 7). If /api/me cannot reach the server at all, or gets no answer
 * within 20 s (not a 401, not an error answer), the phone's copy of the log decides, and nothing
 * new is stored to decide it. (If the headers arrive in time but the body then stalls, the abort
 * reads as an error answer: the error screen with Try again, not this path.) This works because
 * that copy exists only while this phone is signed in, because every way of signing out deletes
 * it. So:
 * - the copy exists: signed in, not confirmed yet (`confirmed: false`). The log works from the
 *   copy, and /api/me is asked again when the phone is back online or the app comes back to the
 *   front. A 401 then deletes the copy, as always.
 * - no copy: signed out. Sign-in screens say that they need a connection.
 */
export type SessionStatus = "checking" | "signedIn" | "signedOut" | "error";
/** "ended": the server said this phone is no longer signed in (a 401 during sync). */
export type SignedOutReason = "thisPhone" | "everywhere" | "deleted" | "ended";

export interface SessionState {
  status: SessionStatus;
  /**
   * False when "signedIn" comes from this phone's copy of the log because the server could not
   * be reached. True once the server has said so.
   */
  confirmed: boolean;
  phonesSignedIn: number;
  /**
   * What this phone's session may do (ADR 0014), as the server said. Null until the server has
   * said so (signed out, or signed in from the phone's copy with no signal). The server checks
   * every request itself; this only decides which buttons to show.
   */
  role: FamilyRole | null;
  /** Phones signed in with the family code. */
  codePhones: number;
  /** Whether the family has a PIN, so the family code opens anything. */
  pinSet: boolean;
  /** The owner's own ways in. Null for everyone but the owner. */
  ownerSignIn: MeResponse["ownerSignIn"];
  /**
   * The person using this phone (ADR 0015): a first name or nickname and who they are to the
   * baby. Null until they say who they are, and while the server cannot be reached.
   */
  caregiver: MeResponse["caregiver"];
  /** Why the last sign-out happened, for the Signed out screen. Memory only. */
  signedOutReason: SignedOutReason | null;
  refresh: () => Promise<void>;
  markSignedOut: (reason: SignedOutReason) => void;
}

const SessionContext = createContext<SessionState | null>(null);

/**
 * The wait before the session layer's try number `attempt` (1, 2, 3 ...): the sync engine's
 * waits (src/log/retry.ts) from its third step, so about 8 s, 16 s, 32 s ... up to 5 minutes.
 */
function waitBefore(attempt: number): number {
  return retryDelay(attempt + 2, Math.random);
}

/**
 * Sync 401s that /api/me did not confirm, closer together than this, count as one run, and each
 * one in a run waits longer before sync starts again. Longer than the longest wait, so a run
 * never resets itself while it is still going.
 */
const UNCONFIRMED_RUN_MS = 2 * MAX_RETRY_MS;

type TimerHandle = ReturnType<typeof setTimeout>;

/**
 * GET /api/me, given up after REQUEST_TIMEOUT_MS like every other request the phone makes. A
 * request that gives up answers "network", so a stalled line (online, but nothing comes back)
 * runs the no-signal path instead of showing "checking" until the browser gives up, which can
 * take minutes.
 */
async function askMe() {
  const controller = new AbortController();
  const timeout = setTimeout(() => {
    controller.abort();
  }, REQUEST_TIMEOUT_MS);
  try {
    return await apiCall("/api/me", meResponseSchema, { signal: controller.signal });
  } finally {
    clearTimeout(timeout);
  }
}

export function SessionProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<SessionStatus>("checking");
  const [confirmed, setConfirmed] = useState(false);
  const [phonesSignedIn, setPhones] = useState(0);
  const [me, setMe] = useState<MeResponse | null>(null);
  const [signedOutReason, setReason] = useState<SignedOutReason | null>(null);
  /** The last /api/me could not reach the server, so it is asked again later. */
  const unreachable = useRef(false);
  /** Shown as signed in from the phone's copy, so a 401 now means "ended", not "never". */
  const signedInLocally = useRef(false);
  /** False once the provider has unmounted: no new timers after that. */
  const active = useRef(false);
  /** The next timed /api/me ask after "could not tell", and how many have run. */
  const recheckTimer = useRef<TimerHandle | null>(null);
  const recheckAttempts = useRef(0);
  /** A sync start held back after repeated unconfirmed 401s. */
  const restartTimer = useRef<TimerHandle | null>(null);
  /** The current run of unconfirmed sync 401s (see UNCONFIRMED_RUN_MS). */
  const unconfirmed = useRef({ count: 0, lastAt: 0 });
  /**
   * Each ask of /api/me (refresh() and checkAfter401()) takes the next number. Answers can
   * arrive in any order, so only the answer to the latest ask is used: an older one is out of
   * date, and a late 401 must never sign out a phone a newer answer said is signed in.
   */
  const latestAsk = useRef(0);
  /**
   * The check of a sync 401 that is under way, so several asks at once send only one. Emptied as
   * soon as a newer ask or a sign-out makes that check's answer out of date.
   */
  const checking = useRef<Promise<void> | null>(null);
  /**
   * A sync request got 401, and nothing has settled it since: a yes or no from /api/me, a
   * sign-out, or finding no copy of the log on this phone. Until then a 401 to any ask means
   * "ended", and an ask that could not tell is asked again on the timer.
   */
  const unsettled = useRef(false);

  const stopTimers = useCallback(() => {
    if (recheckTimer.current !== null) clearTimeout(recheckTimer.current);
    recheckTimer.current = null;
    recheckAttempts.current = 0;
    if (restartTimer.current !== null) clearTimeout(restartTimer.current);
    restartTimer.current = null;
  }, []);

  const markSignedOut = useCallback(
    (reason: SignedOutReason) => {
      // A sign-out is the newest word on the session: an /api/me answer still on its way from
      // before it is out of date and must not sign this phone back in.
      latestAsk.current += 1;
      // A check of a sync 401 still on its way is out of date too, and that 401 is settled: a
      // later one is not read as "ended" in place of the reason given here.
      checking.current = null;
      unsettled.current = false;
      stopTimers();
      unconfirmed.current = { count: 0, lastAt: 0 };
      signedInLocally.current = false;
      unreachable.current = false;
      setReason(reason);
      setPhones(0);
      setMe(null);
      setConfirmed(false);
      setStatus("signedOut");
      // A failed delete (some private modes, a storage fault) must not become an unhandled
      // rejection. The next sign-in deletes the copy again before it starts.
      void wipeLocalData().catch(() => undefined);
      // A person chose to sign out or delete the account: the "Getting started" answers and
      // lesson progress go too, so the next person on a shared phone starts clean
      // (docs/data-map.md). Not on "ended", which the person did not choose.
      // A running timer stops for the same reason. On "ended" it keeps running: Stop then shows
      // the time without saving it, which loses less than throwing the time away.
      if (reason !== "ended") {
        planStore.clear();
        timer.stop(Date.now());
      }
    },
    [stopTimers],
  );

  /**
   * The server said this phone is signed in: show it, and (re)start sync, after `syncAfterMs`
   * when repeated unconfirmed 401s asked for a wait.
   */
  const signedInFromServer = useCallback(
    (data: MeResponse, syncAfterMs = 0) => {
      stopTimers();
      unsettled.current = false;
      unreachable.current = false;
      signedInLocally.current = false;
      setPhones(data.phonesSignedIn);
      setMe(data);
      setCurrentCaregiver(data.caregiver?.id ?? null);
      setReason(null);
      setConfirmed(true);
      setStatus("signedIn");
      // Loads the log code in the background and sends anything still in the outbox. After a 401
      // that /api/me did not confirm, this starts a new engine in place of the one that stopped.
      if (syncAfterMs <= 0 || !active.current) {
        startLogSync().catch(() => undefined);
        return;
      }
      restartTimer.current = setTimeout(() => {
        restartTimer.current = null;
        startLogSync().catch(() => undefined);
      }, syncAfterMs);
    },
    [stopTimers],
  );

  /** The timer calls the latest checkAfter401 through this (set just below it). */
  const checkAfter401Ref = useRef<() => void>(() => undefined);
  /**
   * A sync 401 is not settled and the last ask could not tell (no network, no answer in time, or
   * an error). Keep everything, and ask again on the timer, or sooner if the phone comes back
   * online or to the front; a 401 then means "ended" (refresh() below).
   */
  const askAgainLater = useCallback(() => {
    if (!active.current) return;
    unreachable.current = true;
    signedInLocally.current = true;
    if (recheckTimer.current !== null) return;
    recheckAttempts.current += 1;
    recheckTimer.current = setTimeout(() => {
      recheckTimer.current = null;
      checkAfter401Ref.current();
    }, waitBefore(recheckAttempts.current));
  }, []);

  const refresh = useCallback(async () => {
    const ask = ++latestAsk.current;
    // A check still on its way is now out of date: the next sync 401 gets a check of its own.
    checking.current = null;
    // So is a recheck waiting on the timer: it must not cut this ask short. If this one cannot
    // tell either, askAgainLater() sets the timer again.
    if (recheckTimer.current !== null) {
      clearTimeout(recheckTimer.current);
      recheckTimer.current = null;
      // It never ran, so it does not make the next wait longer.
      recheckAttempts.current -= 1;
    }
    const result = await askMe();
    // A newer ask is under way or has answered: this answer is out of date.
    if (ask !== latestAsk.current) return;
    if (result.ok) {
      signedInFromServer(result.data);
    } else if (result.error === "unauthorized") {
      unreachable.current = false;
      // It looked signed in from the phone's copy, or a sync 401 was still not settled: the
      // server says the session is not there any more.
      if (signedInLocally.current || unsettled.current) {
        markSignedOut("ended");
        return;
      }
      stopTimers();
      setConfirmed(false);
      setMe(null);
      setStatus("signedOut");
      // Whatever an earlier session left on this phone (for example, signed out everywhere
      // from another phone while this one was closed) is deleted now.
      void wipeLocalData().catch(() => undefined);
    } else if (result.error === "network") {
      unreachable.current = true;
      const hasLocalCopy = await localDataExists();
      if (ask !== latestAsk.current) return;
      signedInLocally.current = hasLocalCopy;
      setConfirmed(false);
      setMe(null);
      setStatus(hasLocalCopy ? "signedIn" : "signedOut");
      if (hasLocalCopy) {
        // The log screens work from the phone's copy; changes wait in the outbox.
        startLogSync().catch(() => undefined);
        if (unsettled.current) askAgainLater();
      } else {
        // Signed out, with nothing on the phone to protect: there is no sync 401 left to settle.
        unsettled.current = false;
        stopTimers();
      }
    } else {
      setStatus("error");
      if (unsettled.current) askAgainLater();
    }
  }, [askAgainLater, markSignedOut, signedInFromServer, stopTimers]);

  /**
   * Asks /api/me whether a sync 401 meant the session ended (see the top of this file). Run
   * after the 401 itself, then by the timer while the answer is "could not tell".
   */
  const checkAfter401 = useCallback(() => {
    if (checking.current !== null) return;
    const check: Promise<void> = (async () => {
      const ask = ++latestAsk.current;
      const result = await askMe();
      if (!active.current || ask !== latestAsk.current) return;
      if (result.ok) {
        // Signed in. If this 401 came soon after another unconfirmed one, wait before the new
        // engine sends again.
        const { count } = unconfirmed.current;
        signedInFromServer(result.data, count >= 2 ? waitBefore(count - 1) : 0);
      } else if (result.error === "unauthorized") {
        markSignedOut("ended");
      } else {
        setConfirmed(false);
        askAgainLater();
      }
    })().finally(() => {
      // Only its own place: a sign-out or a newer ask may have let another check take it.
      if (checking.current === check) checking.current = null;
    });
    checking.current = check;
  }, [askAgainLater, markSignedOut, signedInFromServer]);
  useEffect(() => {
    checkAfter401Ref.current = checkAfter401;
  }, [checkAfter401]);

  /** A sync request got 401: count it in the current run, then ask /api/me. */
  const confirmSyncUnauthorized = useCallback(() => {
    unsettled.current = true;
    const now = Date.now();
    const run = unconfirmed.current;
    run.count = now - run.lastAt > UNCONFIRMED_RUN_MS ? 1 : run.count + 1;
    run.lastAt = now;
    checkAfter401();
  }, [checkAfter401]);

  useEffect(() => {
    active.current = true;
    setUnauthorizedHandler(confirmSyncUnauthorized);
    void refresh();
    // Ask the server again once it may be reachable: back online, or back in front.
    const askAgain = () => {
      if (unreachable.current && document.visibilityState === "visible") void refresh();
    };
    window.addEventListener("online", askAgain);
    document.addEventListener("visibilitychange", askAgain);
    return () => {
      window.removeEventListener("online", askAgain);
      document.removeEventListener("visibilitychange", askAgain);
      active.current = false;
      stopTimers();
      setUnauthorizedHandler(() => undefined);
      stopLogSync();
    };
  }, [refresh, confirmSyncUnauthorized, stopTimers]);

  const value = useMemo(
    () => ({
      status,
      confirmed,
      phonesSignedIn,
      role: me?.role ?? null,
      codePhones: me?.codePhones ?? 0,
      pinSet: me?.pinSet ?? false,
      ownerSignIn: me?.ownerSignIn ?? null,
      caregiver: me?.caregiver ?? null,
      signedOutReason,
      refresh,
      markSignedOut,
    }),
    [status, confirmed, phonesSignedIn, me, signedOutReason, refresh, markSignedOut],
  );
  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession(): SessionState {
  const value = useContext(SessionContext);
  if (value === null) {
    throw new Error("useSession() needs a <SessionProvider> above it.");
  }
  return value;
}

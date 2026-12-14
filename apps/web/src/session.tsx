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
 * - no answer, or an error: nothing is deleted yet. It is asked again when the phone is back
 *   online or the app comes back to the front, as when the app opens with no signal.
 *
 * OPENED WITH NO SIGNAL (Block 7). If /api/me cannot reach the server at all (not a 401, not an
 * error answer), the phone's copy of the log decides, and nothing new is stored to decide it:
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

  const markSignedOut = useCallback((reason: SignedOutReason) => {
    signedInLocally.current = false;
    unreachable.current = false;
    setReason(reason);
    setPhones(0);
    setMe(null);
    setConfirmed(false);
    setStatus("signedOut");
    void wipeLocalData();
    // A person chose to sign out or delete the account: the "Getting started" answers and
    // lesson progress go too, so the next person on a shared phone starts clean
    // (docs/data-map.md). Not on "ended", which the person did not choose.
    // A running timer stops for the same reason. On "ended" it keeps running: Stop then shows
    // the time without saving it, which loses less than throwing the time away.
    if (reason !== "ended") {
      planStore.clear();
      timer.stop(Date.now());
    }
  }, []);

  /** The server said this phone is signed in: show it, and (re)start sync. */
  const signedInFromServer = useCallback((data: MeResponse) => {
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
    startLogSync().catch(() => undefined);
  }, []);

  const refresh = useCallback(async () => {
    const result = await apiCall("/api/me", meResponseSchema);
    if (result.ok) {
      signedInFromServer(result.data);
    } else if (result.error === "unauthorized") {
      unreachable.current = false;
      if (signedInLocally.current) {
        // It looked signed in from the phone's copy; the server says it is not any more.
        markSignedOut("ended");
        return;
      }
      setConfirmed(false);
      setMe(null);
      setStatus("signedOut");
      // Whatever an earlier session left on this phone (for example, signed out everywhere
      // from another phone while this one was closed) is deleted now.
      void wipeLocalData();
    } else if (result.error === "network") {
      unreachable.current = true;
      const hasLocalCopy = await localDataExists();
      signedInLocally.current = hasLocalCopy;
      setConfirmed(false);
      setMe(null);
      setStatus(hasLocalCopy ? "signedIn" : "signedOut");
      if (hasLocalCopy) {
        // The log screens work from the phone's copy; changes wait in the outbox.
        startLogSync().catch(() => undefined);
      }
    } else {
      setStatus("error");
    }
  }, [markSignedOut, signedInFromServer]);

  /** The check of a sync 401 that is under way, so several 401s at once ask only once. */
  const checking401 = useRef<Promise<void> | null>(null);
  /** A sync request got 401: ask /api/me before deleting anything (see the top of this file). */
  const confirmSyncUnauthorized = useCallback(() => {
    checking401.current ??= (async () => {
      const result = await apiCall("/api/me", meResponseSchema);
      if (result.ok) {
        signedInFromServer(result.data);
      } else if (result.error === "unauthorized") {
        markSignedOut("ended");
      } else {
        // Could not tell. Keep everything, and ask again once the server may answer; a 401
        // then means "ended" (refresh() above).
        unreachable.current = true;
        signedInLocally.current = true;
        setConfirmed(false);
      }
    })().finally(() => {
      checking401.current = null;
    });
  }, [markSignedOut, signedInFromServer]);

  useEffect(() => {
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
      setUnauthorizedHandler(() => undefined);
      stopLogSync();
    };
  }, [refresh, confirmSyncUnauthorized]);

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

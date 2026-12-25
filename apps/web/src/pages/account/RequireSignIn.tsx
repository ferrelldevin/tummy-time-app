import type { ReactNode } from "react";
import { ErrorState, LoadingState } from "../../components/StateViews";
import { useSession } from "../../session";
import { SignedOut } from "./SignedOut";
import { Welcome } from "./Welcome";

/**
 * Only the Log and the account screens need sign-in. Home, Lessons and When to call never do.
 * Signed out: the Welcome screen (or Signed out, right after signing out). Still asking the server: the loading state. Server not
 * reachable: the error state with Try again.
 *
 * Signed out, Welcome is shown HERE, in place of the screen, at the same address. It is not a
 * redirect to /welcome. A redirect is a one-time step decided while signed out and carried out a
 * moment later, so it could land after a sign-in had finished and take the person away from the
 * Log for good (issue #110). Shown in place, the screen follows the session: once it says
 * "signed in", the Log (or "Who is using this phone?") takes Welcome's place by itself.
 */
export function RequireSignIn({ children }: { children: ReactNode }) {
  const { status, refresh, signedOutReason } = useSession();
  if (status === "checking") return <LoadingState />;
  if (status === "error") return <ErrorState onRetry={() => void refresh()} />;
  if (status === "signedOut") {
    // Just signed out or deleted from this screen: say so, rather than the Welcome screen.
    return signedOutReason ? <SignedOut focusHeading /> : <Welcome />;
  }
  return children;
}

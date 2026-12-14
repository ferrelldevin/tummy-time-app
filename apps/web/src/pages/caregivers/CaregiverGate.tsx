import { lazy, Suspense } from "react";
import type { ReactNode } from "react";
import { LoadingState } from "../../components/StateViews";
import { useSession } from "../../session";

// Loads with the log screens, the first time someone needs to say who they are.
const WhoIsUsing = lazy(() => import("../log/LogRoutes").then((m) => ({ default: m.WhoIsUsing })));

/**
 * Before the log and the timer (ADR 0015): a signed-in person who has not said who they are sees
 * "Who is using this phone?" first, so every time they log carries their name. Only once the
 * server has answered: with no signal the log still opens from the phone's copy, and a new entry
 * is tagged by the server when it syncs.
 */
export function CaregiverGate({ children }: { children: ReactNode }) {
  const { status, confirmed, caregiver } = useSession();
  if (status === "signedIn" && confirmed && caregiver === null) {
    return (
      <Suspense fallback={<LoadingState />}>
        <WhoIsUsing />
      </Suspense>
    );
  }
  return children;
}

import { lazy, Suspense } from "react";
import { LoadingState } from "../components/StateViews";

// The page, its steps and its tabs load when it is opened (install/InstallScreens.tsx).
const InstallGuidePage = lazy(() =>
  import("../install/InstallScreens").then((m) => ({ default: m.InstallGuidePage })),
);

/**
 * How to put the app on the home screen. Public: no sign-in. Other screens link here, among them
 * the "Add TeleTummy to your home screen" card (install/InstallPrompt.tsx).
 */
export function AddToHomeScreen() {
  return (
    <Suspense fallback={<LoadingState />}>
      <InstallGuidePage />
    </Suspense>
  );
}

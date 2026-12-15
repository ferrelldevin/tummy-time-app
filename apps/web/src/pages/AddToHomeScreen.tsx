import { lazy, Suspense } from "react";
import { Page } from "../components/Page";
import { LoadingState } from "../components/StateViews";
import { en } from "../strings/en";

// The steps and tabs load when the page is opened (install/InstallGuide.tsx).
const InstallGuide = lazy(() => import("../install/InstallGuide"));

/**
 * How to put the app on the home screen. Public: no sign-in. Linked from Home, Account and the
 * "Add TeleTummy to your home screen" card (install/InstallPrompt.tsx).
 */
export function AddToHomeScreen() {
  return (
    <Page title={en.install.title}>
      <Suspense fallback={<LoadingState />}>
        <InstallGuide />
      </Suspense>
    </Page>
  );
}

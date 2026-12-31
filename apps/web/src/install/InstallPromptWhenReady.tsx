import { lazy, Suspense, useEffect, useState } from "react";
import { watchForFirstLesson } from "./moment";

// The card, its rules and its words load only once a lesson is done, so none of it is in the
// app's first load (the 150 KB budget). InstallScreens.tsx says why the card shares a file with
// the steps page.
const InstallPrompt = lazy(() =>
  import("./InstallScreens").then((m) => ({ default: m.InstallPrompt })),
);

/**
 * Mounted once in App.tsx, for as long as the app is open. Loads nothing until the first lesson is
 * done (moment.ts), then loads the card's logic, which draws the card into its spot on Home
 * (slot.ts). Kept in memory only: a fresh open of the app starts again.
 */
export function InstallPromptWhenReady() {
  const [ready, setReady] = useState(false);
  useEffect(
    () =>
      watchForFirstLesson(() => {
        setReady(true);
      }),
    [],
  );
  if (!ready) return null;
  return (
    <Suspense fallback={null}>
      <InstallPrompt />
    </Suspense>
  );
}

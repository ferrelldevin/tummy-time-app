import { lazy, Suspense, useEffect, useState } from "react";
import { watchForMoment } from "./moment";

// The card, its rules and its words load only once the moment comes, so none of it is in the
// app's first load (the 150 KB budget). InstallScreens.tsx says why the card shares a file with
// the steps page.
const InstallPrompt = lazy(() =>
  import("./InstallScreens").then((m) => ({ default: m.InstallPrompt })),
);

/**
 * Mounted once in App.tsx, for as long as the app is open. Draws nothing until the person has
 * done something during this visit (moment.ts: a lesson finished, or a tummy time timed), then
 * loads the card. Kept in memory only: a fresh open of the app starts again.
 */
export function InstallPromptWhenReady() {
  const [ready, setReady] = useState(false);
  useEffect(
    () =>
      watchForMoment(() => {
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

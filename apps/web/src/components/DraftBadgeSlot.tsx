import { lazy, Suspense } from "react";

// Whether any lesson is a draft is known only from the lesson files, which load in their own file
// so the first screen stays small (see App.tsx). The badge comes in with them, and its code is in
// DraftBadge.tsx, which loads with them, so the first screen carries only this slot.
const LoadedBadge = lazy(() =>
  import("../pages/ContentRoutes").then((m) => ({ default: m.DraftBadgeRoute })),
);

/** What Home draws at its foot: the badge, once the lesson files are in. Nothing while they load. */
export function DraftBadgeSlot() {
  return (
    <Suspense fallback={null}>
      <LoadedBadge />
    </Suspense>
  );
}

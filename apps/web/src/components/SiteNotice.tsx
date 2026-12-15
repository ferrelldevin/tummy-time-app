import { lazy, Suspense } from "react";
import type { Lesson } from "@tummy/shared";
import { en } from "../strings/en";
import { Alert } from "./Alert";

/** True when the build was made with SITE_BANNER=test. Anything else means the real site. */
export function isTestSite(value: string): boolean {
  return value === "test";
}

/** True while any lesson is still a draft (`status: placeholder`, not yet signed off). */
export function hasDraftLessons(lessons: readonly Lesson[]): boolean {
  return lessons.some((lesson) => lesson.status === "placeholder");
}

/**
 * The one notice that says what is not final yet, shown on Home and About only. It says
 * "Test site. Sample data." on a test site (build setting SITE_BANNER=test, build plan Block 8),
 * and, on Home, that the lessons are drafts while any lesson is one. About shows only the test-site
 * line, because its own card already says everything is a draft. With neither, it draws nothing,
 * so the real site with signed-off lessons shows no notice at all.
 *
 * It used to be a strip on every screen, and every lesson screen had its own draft box. Devin
 * moved both here so screens are designed as a real family will see them. Each draft lesson still
 * shows the small "Draft" tag on its card and on every lesson screen. When to call, the crying
 * coach and the other safety screens keep their own draft label; this notice does not replace
 * those.
 *
 * Everything about the notice is in this file (plus its two lines in the string catalog and the
 * route in pages/ContentRoutes.tsx), so it is easy to remove once the real site is live.
 * `testSite` exists so tests can try both states without rebuilding.
 */
export function SiteNotice({
  testSite = isTestSite(__SITE_BANNER__),
  draftLessons,
}: {
  testSite?: boolean;
  draftLessons: boolean;
}) {
  if (!testSite && !draftLessons) return null;
  return (
    // Not a live region: it is there when the screen opens, so it is read once, in page order.
    <Alert kind="info" live={false}>
      {testSite ? <span>{en.testSiteBanner}</span> : null}
      {testSite && draftLessons ? " " : null}
      {draftLessons ? <span>{en.draftLessonsNotice}</span> : null}
    </Alert>
  );
}

// Whether any lesson is a draft is known only from the lesson files, which load in their own
// file so Home stays small (see App.tsx). The notice comes in with them.
const LoadedNotice = lazy(() =>
  import("../pages/ContentRoutes").then((m) => ({ default: m.SiteNoticeRoute })),
);

/** What Home draws: the notice, once the lesson files are in. Nothing while they load. */
export function SiteNoticeSlot() {
  return (
    <Suspense fallback={null}>
      <LoadedNotice />
    </Suspense>
  );
}

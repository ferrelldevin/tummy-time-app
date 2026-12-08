import { NEW_VISIT_AFTER_MS } from "../plan/store";
import { forgetStudyStatus, recordEvent, resumeStudySending } from "./recorder";

/**
 * Visit events (Block 10). A visit starts when the app opens, or when it comes back after
 * NEW_VISIT_AFTER_MS hidden (the same rule the activity check-in uses). The visit that ended is
 * recorded then, with the time the app was hidden. Nothing is recorded unless the study is on
 * and a caregiver here has consented (recordEvent decides).
 */
export function startStudyVisits(
  doc: Pick<Document, "addEventListener" | "visibilityState"> = document,
): void {
  let hiddenAt: number | null = null;
  recordEvent({ type: "visit_start", appVersion: __APP_VERSION__ });
  resumeStudySending();
  doc.addEventListener("visibilitychange", () => {
    if (doc.visibilityState === "hidden") {
      hiddenAt = Date.now();
      return;
    }
    if (hiddenAt !== null && Date.now() - hiddenAt >= NEW_VISIT_AFTER_MS) {
      recordEvent({ type: "visit_end" }, new Date(hiddenAt));
      forgetStudyStatus();
      recordEvent({ type: "visit_start", appVersion: __APP_VERSION__ });
    }
    hiddenAt = null;
  });
}

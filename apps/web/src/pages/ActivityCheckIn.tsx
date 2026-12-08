import { useEffect, useRef, useState } from "react";
import type { Lesson } from "@tummy/shared";
import { Button } from "../components/Button";
import { Dialog } from "../components/Dialog";
import { Link } from "../components/Link";
import { fill } from "../plan/format";
import {
  checkInShownThisVisit,
  markCheckInShown,
  planStore,
  resetVisit,
  usePlan,
  wasSavedThisVisit,
  type How,
} from "../plan/store";
import { en } from "../strings/en";
import { HowItWent } from "./GuidedLesson";
import { recordEvent } from "../study/recorder";

/** Records a research event for the check-in (Block 10). Nothing unless the study is on. */
function checkIn(lessonId: string, result: "shown" | "yes" | "not-yet" | "closed" | "try-now") {
  recordEvent({ type: "checkin_result", lessonId, result });
}

/** Tests only: start a new visit. */
export function resetCheckInVisit(): void {
  resetVisit();
}

/**
 * The activity to ask about, if any: saved for later on an earlier visit, not closed, from another
 * lesson. One saved during this visit waits, as the lesson promised ("We'll ask you next time").
 */
export function pendingActivity(
  activities: ReturnType<typeof planStore.get>["activities"],
  lessons: Lesson[],
  currentLessonId: string,
): { lesson: Lesson; heading: string } | null {
  for (const lesson of lessons) {
    if (lesson.id === currentLessonId) continue;
    const activity = activities[lesson.id];
    if (activity?.status !== "later" || activity.checkInClosed) continue;
    if (wasSavedThisVisit(lesson.id)) continue;
    const tryScreen = lesson.screens?.find((s) => s.type === "try");
    if (tryScreen) return { lesson, heading: tryScreen.heading };
  }
  return null;
}

/**
 * "Let's check in!" for an activity saved for later (the client's sample lesson, "Try it").
 * Yes asks how it went; Not yet keeps it saved; Try it now opens that lesson's activity;
 * "Close and don't ask again" keeps it saved and stops the check-in. Escape only puts it off.
 */
export function ActivityCheckIn({
  lessons,
  currentLessonId,
}: {
  lessons: Lesson[];
  currentLessonId: string;
}) {
  const { activities } = usePlan();
  // Decided once, when the lesson opens: answering must not make a different activity pop up.
  // The initializer stays pure (React may call it twice in development); the effect records it.
  const [pending] = useState(() =>
    checkInShownThisVisit() ? null : pendingActivity(activities, lessons, currentLessonId),
  );
  useEffect(() => {
    if (!pending) return;
    markCheckInShown();
    checkIn(pending.lesson.id, "shown");
  }, [pending]);
  const [open, setOpen] = useState(pending !== null);
  const [asking, setAsking] = useState(false);
  // "Yes" disappears when pressed: move focus to the question that replaces it, inside the dialog.
  const howHeading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (asking) howHeading.current?.focus();
  }, [asking]);
  if (!pending) return null;

  const close = () => {
    setOpen(false);
  };
  const answer = (how?: How) => {
    planStore.saveActivity(pending.lesson.id, "done", how);
    if (how) {
      recordEvent({
        type: "activity_how",
        lessonId: pending.lesson.id,
        contentVersion: pending.lesson.version,
        how,
      });
    }
    close();
  };

  return (
    <Dialog
      open={open}
      onClose={close}
      title={en.guided.checkInTitle}
      closeLabel={en.guided.checkInClose}
      onCloseButton={() => {
        planStore.closeCheckIn(pending.lesson.id);
        checkIn(pending.lesson.id, "closed");
      }}
    >
      {asking ? (
        <HowItWent
          headingRef={howHeading}
          onPick={answer}
          onSkip={() => {
            answer();
          }}
        />
      ) : (
        <div className="stack">
          <p>{fill(en.guided.checkInBody, { activity: pending.heading })}</p>
          <Button
            block
            onClick={() => {
              checkIn(pending.lesson.id, "yes");
              setAsking(true);
            }}
          >
            {en.guided.checkInYes}
          </Button>
          <Button
            block
            variant="secondary"
            onClick={() => {
              checkIn(pending.lesson.id, "not-yet");
              close();
            }}
          >
            {en.guided.checkInNotYet}
          </Button>
          <Link
            to={`/lessons/${pending.lesson.id}?step=try`}
            appearance="secondary"
            block
            onClick={() => {
              checkIn(pending.lesson.id, "try-now");
              close();
            }}
          >
            {en.guided.checkInGo}
          </Link>
        </div>
      )}
    </Dialog>
  );
}

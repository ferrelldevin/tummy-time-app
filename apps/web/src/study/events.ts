import type { Lesson } from "@tummy/shared";
import { recordEvent } from "./recorder";

/**
 * Small helpers so a screen records an event in one line (Block 10). Each one goes through
 * recordEvent(), which records nothing unless the study is on and a caregiver has consented.
 */

export function lessonEvents(lesson: Pick<Lesson, "id" | "version">) {
  const base = { lessonId: lesson.id, contentVersion: lesson.version };
  return {
    /** The lesson was opened (again, if it is opened twice). Not "started reading". */
    start: () => {
      recordEvent({ type: "lesson_start", ...base });
    },
    finish: () => {
      recordEvent({ type: "lesson_finish", ...base });
    },
    screen: (n: number) => {
      recordEvent({ type: "screen_view", ...base, screen: n });
    },
    /**
     * An answer to a quick check or a picture sort. Both are recorded the same way, by place,
     * never by the words on the screen, so an answer means the same in every language:
     * item "check-2" or "picture-3", choice "choice-1" for the first choice shown.
     * Changing an answer records it again; the last one is the caregiver's final answer.
     */
    answer: (itemId: string, choiceIndex: number) => {
      recordEvent({
        type: "check_answer",
        ...base,
        itemId,
        choice: `choice-${String(choiceIndex + 1)}`,
      });
    },
    offered: () => {
      recordEvent({ type: "activity_offered", ...base });
    },
    choice: (choice: "did-it" | "later") => {
      recordEvent({ type: "activity_choice", ...base, choice });
    },
    how: (how: "really-well" | "okay" | "a-little-hard" | "had-to-stop") => {
      recordEvent({ type: "activity_how", ...base, how });
    },
    media: (action: "play" | "replay" | "transcript" | "audio") => {
      recordEvent({ type: "media_action", ...base, action });
    },
  };
}

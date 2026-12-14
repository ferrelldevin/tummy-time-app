import type { WordListGroup } from "@tummy/shared";
import type { en as English } from "../strings/en";

/**
 * The words each word-list sign-off covers (ADR 0019). The review pack shows these groups to the
 * clinician, and the sign-off record fingerprints exactly these objects, so the two cannot drift.
 *
 * The coach is the whole `babyCrying` group: every word on that screen is clinical content (plan,
 * Block 13), its buttons and step labels included. "Every lesson" is every word the lesson
 * frame shows around a lesson's own content, whatever the lesson: the draft label, the help and
 * care-team lines, the video and photo notes, and the "how did it go" question with its answers,
 * its skip button and what it says after. A line added to the lesson frame belongs here too.
 *
 * This file imports nothing at run time (the imports above are types only), so the content
 * scripts can load it with Node and pass in the word list themselves.
 */
export function wordListWords(strings: typeof English): Record<WordListGroup, object> {
  return {
    "baby-crying": strings.babyCrying,
    "every-lesson": {
      draftLabel: strings.draftLabel,
      getHelp: strings.lessons.getHelp,
      careTeamNote: strings.lessons.careTeamNote,
      videoSoon: strings.lessons.videoSoon,
      videoSoonBody: strings.lessons.videoSoonBody,
      captionsSoon: strings.lessons.captionsSoon,
      videoPlannedLabel: strings.lessons.videoPlannedLabel,
      photoCredit: strings.guided.photoCredit,
      howTitle: strings.guided.howTitle,
      how: strings.guided.how,
      howSkip: strings.guided.howSkip,
      savedDone: strings.guided.savedDone,
      savedLater: strings.guided.savedLater,
    },
  };
}

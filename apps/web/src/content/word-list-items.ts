import type { WordListGroup } from "@tummy/shared";
import type { en as English } from "../strings/en";

/**
 * The words each word-list sign-off covers (ADR 0019). The review pack shows these groups to the
 * clinician, and the sign-off record fingerprints exactly these objects, so the two cannot drift.
 *
 * The coach is the whole `babyCrying` group: every word on that screen is clinical content (plan,
 * Block 13), its buttons and step labels included. "Every lesson" is the lines the app shows on
 * every lesson, whatever the lesson.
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
      howTitle: strings.guided.howTitle,
      how: strings.guided.how,
    },
  };
}

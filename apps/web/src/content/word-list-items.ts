import type { WordListGroup } from "@tummy/shared";
import type { en as English } from "../strings/en";

/**
 * The words each word-list sign-off covers (ADR 0019). The review pack shows these groups to the
 * clinician, and the sign-off record fingerprints exactly these objects, so the two cannot drift.
 *
 * The coach is the whole `babyCrying` group: every word on that screen is clinical content (plan,
 * Block 13), its buttons and step labels included. "Every lesson" is the sentences and choices
 * the lesson frame shows around a lesson's own content, whatever the lesson: the help and
 * care-team lines, the video and photo notes, the line before the quiz, and the try-it activity's
 * buttons, its "how did it go" question with its answers and replies, and the later check-in that
 * asks about it again. Left out on purpose: screen headings ("Remember", "What you learned"), navigation
 * (Next, Back), progress and status marks ("Done. Nice work.", the "Draft" tag) and quiz
 * right/wrong feedback, which say nothing about care. The Draft tag and the draft label say what
 * is not signed off yet, and both go away once it is, so a sign-off cannot cover them (ADR 0019,
 * note of 15 Dec 2026). Lesson screens show the tag, not the label, since Devin's one-notice
 * change. Adding a sentence or choice to the lesson frame means
 * adding it here and to the review pack; no test can see what the screens show.
 *
 * This file imports nothing at run time (the imports above are types only), so the content
 * scripts can load it with Node and pass in the word list themselves.
 */
export function wordListWords(strings: typeof English): Record<WordListGroup, object> {
  return {
    "baby-crying": strings.babyCrying,
    "every-lesson": {
      getHelp: strings.lessons.getHelp,
      careTeamNote: strings.lessons.careTeamNote,
      videoSoon: strings.lessons.videoSoon,
      videoSoonBody: strings.lessons.videoSoonBody,
      captionsSoon: strings.lessons.captionsSoon,
      checkIntro: strings.lessons.checkIntro,
      videoPlannedLabel: strings.lessons.videoPlannedLabel,
      photoCredit: strings.guided.photoCredit,
      tryDid: strings.guided.tryDid,
      tryLater: strings.guided.tryLater,
      howTitle: strings.guided.howTitle,
      how: strings.guided.how,
      howSkip: strings.guided.howSkip,
      savedDone: strings.guided.savedDone,
      savedLater: strings.guided.savedLater,
      checkInTitle: strings.guided.checkInTitle,
      checkInBody: strings.guided.checkInBody,
      checkInYes: strings.guided.checkInYes,
      checkInNotYet: strings.guided.checkInNotYet,
      checkInGo: strings.guided.checkInGo,
      checkInClose: strings.guided.checkInClose,
    },
  };
}

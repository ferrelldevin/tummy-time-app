import type { Lesson } from "@tummy/shared";
import { en } from "../strings/en";
import { media } from "./LessonVideo";

type Step = Lesson["steps"][number];

/** A step the care team still has to write starts with this. It is shown as a marked gap. */
export const CARE_TEAM_GAP = "CARE TEAM:";

/**
 * A lesson's numbered steps. Shared by the scrolling lesson page and the guided player's "steps"
 * screen (ADR 0017), so a care-team gap looks the same in both. `first` is the number of the
 * first step shown, so steps split across screens keep counting (3, 4 after 1, 2).
 */
export function StepList({ steps, first = 1 }: { steps: readonly Step[]; first?: number }) {
  return (
    <ol
      className="steps"
      role="list"
      start={first === 1 ? undefined : first}
      // The numbers are drawn by a CSS counter, so start it one below the first step.
      style={first === 1 ? undefined : { counterReset: `step ${String(first - 1)}` }}
    >
      {steps.map((step, i) =>
        step.text.startsWith(CARE_TEAM_GAP) ? (
          <li key={i} className="steps__item steps__item--gap">
            <p>
              <strong>{en.lessons.careTeamNote}:</strong>{" "}
              {step.text.slice(CARE_TEAM_GAP.length).trim()}
            </p>
          </li>
        ) : (
          <li key={i} className="steps__item">
            <p>{step.text}</p>
            {step.image && step.alt ? (
              <img className="step-image" src={media(step.image)} alt={step.alt} loading="lazy" />
            ) : null}
          </li>
        ),
      )}
    </ol>
  );
}

import { en } from "../strings/en";

/**
 * The small "Draft" tag on a lesson that a clinician has not signed off yet (`status:
 * placeholder`): on its card in the lesson list and on every lesson screen.
 *
 * Sighted people see one word, "Draft" (Devin chose the small tag over a box on every screen); the
 * Draft badge at the foot of the same screen opens the full sentence. Screen readers hear the full placeholder
 * label here, in the tag itself, with no popover to find: the rest of the sentence is in the tag as
 * text that is hidden on screen but read in order. So the tag's text is always the whole of
 * en.draftLabel, "Draft. Not yet reviewed by a clinician." (CLAUDE.md: medical wording carries the
 * placeholder label). There is no title attribute: a tooltip cannot be reached by touch or keyboard,
 * and screen readers would read the sentence twice.
 */
export function DraftTag() {
  return (
    <span className="tag tag--draft">
      {en.lessons.draftTag}
      <span className="visually-hidden">{en.lessons.draftTagRest}</span>
    </span>
  );
}

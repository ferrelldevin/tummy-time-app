import { fireEvent, within } from "@testing-library/react";
import { expect } from "vitest";
import { en } from "../strings/en";

/**
 * Every lesson Draft tag in `root` (at least one) gives screen readers the whole placeholder label,
 * "Draft. Not yet reviewed by a clinician." (components/DraftTag.tsx). A tag's text content is what
 * a screen reader reads, the visually hidden part included.
 */
export function expectDraftTagsSayNotReviewed(root: ParentNode) {
  const tags = Array.from(root.querySelectorAll(".tag--draft"));
  expect(tags.length, "a draft lesson shows its Draft tag").toBeGreaterThan(0);
  for (const tag of tags) {
    expect(tag.textContent.toLowerCase()).toContain("not yet reviewed by a clinician");
  }
}

/**
 * The Draft badge at the foot of a screen that shows Draft tags: one tap opens the full
 * placeholder sentence for sighted people, who see only the word on each tag. The badge left the
 * header (Dec 30), so each screen with tags carries its own, as Home does.
 */
export function expectDraftBadgeAtFoot(root: HTMLElement) {
  const foot = root.querySelector<HTMLElement>(".page-draft");
  expect(foot, "the screen has the Draft badge at its foot").not.toBeNull();
  if (!foot) return;
  const badge = within(foot).getByRole("button", { name: en.draftBadge.label });
  fireEvent.click(badge);
  expect(within(foot).getByRole("dialog", { name: en.draftBadge.label }).textContent).toContain(
    en.draftLabel,
  );
  fireEvent.click(badge);
}

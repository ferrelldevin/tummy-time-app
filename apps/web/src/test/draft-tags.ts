import { expect } from "vitest";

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

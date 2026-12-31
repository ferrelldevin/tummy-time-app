import { expect } from "@playwright/test";
import type { Locator, Page } from "@playwright/test";

/** The placeholder label (en.draftLabel). */
export const DRAFT_LABEL = "Draft. Not yet reviewed by a clinician.";

/**
 * A lesson Draft tag (components/DraftTag.tsx): on screen the one word "Draft"; its text, which
 * screen readers read, is the whole label, the rest of it in a part clipped to 1 px.
 */
export async function expectDraftTag(tag: Locator) {
  await expect(tag).toBeVisible();
  await expect(tag).toHaveText(DRAFT_LABEL);
  const rest = tag.locator(".visually-hidden");
  await expect(rest).toHaveText(". Not yet reviewed by a clinician.");
  const box = await rest.boundingBox();
  expect(box?.width ?? 0, "the rest of the label is hidden on screen").toBeLessThanOrEqual(1);
}

/**
 * A draft box: the full label anywhere on the page other than inside a lesson Draft tag. A lesson
 * screen has none (the tag says it, and the Draft badge at its foot opens it); a safety screen
 * keeps its own.
 */
export function draftBoxes(page: Page): Locator {
  return page.getByText(DRAFT_LABEL).and(page.locator(":not(.tag--draft)"));
}

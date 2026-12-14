/**
 * The safety basics every tummy time lesson leads with (content style guide). The app shows this
 * paragraph as one checked line, and the short-screen test leaves it out of the sentence count, so
 * it must match the whole paragraph: a paragraph that only starts with these words and goes on to
 * teach stays ordinary prose.
 */
export const SAFETY_BASICS = /^Baby awake, always watched(, on a firm, flat surface)?\.$/;

export function isSafetyBasics(paragraph: string): boolean {
  return SAFETY_BASICS.test(paragraph.trim());
}

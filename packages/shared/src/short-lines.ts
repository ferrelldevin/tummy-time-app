/**
 * Short lines in a lesson's text (walkthrough 69). A blank line starts a new paragraph. A
 * paragraph whose every line starts with "- " is a list of short lines: the app shows it as a
 * list, and the word checks read it as the same sentences joined, so cutting a paragraph into
 * lines never counts as changing the client's words. A paragraph that mixes dashed and plain
 * lines is refused by the content schema, because it would show its dashes as text.
 */
const MARKER = /^\s*-\s+/;

/** The paragraphs of a lesson text, trimmed, with empty ones left out. */
export function paragraphsOf(text: string): string[] {
  return text
    .replace(/\r\n/g, "\n")
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean);
}

/** The short lines of a list paragraph, without their markers; null for a plain paragraph. */
export function shortLines(paragraph: string): string[] | null {
  const lines = paragraph.trim().split("\n");
  if (!lines.every((line) => MARKER.test(line))) return null;
  return lines.map((line) => line.replace(MARKER, "").trim());
}

/** True when some, but not all, lines of a paragraph start with "- ". */
export function mixesShortLines(paragraph: string): boolean {
  const lines = paragraph.trim().split("\n");
  const dashed = lines.filter((line) => MARKER.test(line)).length;
  return dashed > 0 && dashed < lines.length;
}

/** A paragraph as plain words: a list paragraph's lines joined by spaces. */
export function asProse(paragraph: string): string {
  return shortLines(paragraph)?.join(" ") ?? paragraph.trim();
}

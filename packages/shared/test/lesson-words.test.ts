import { createHash } from "node:crypto";
import { asProse, paragraphsOf } from "../src/short-lines.js";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { parse } from "yaml";

/**
 * Re-splitting a lesson onto short screens (ADR 0017) is layout: the words wait for a clinician,
 * so a moved sentence must keep its exact words. This test fingerprints each re-split lesson's
 * caregiver words as a sorted list, so screens can be reordered or split, but adding, dropping or
 * changing a word fails here.
 *
 * Each fingerprint was taken from the lesson as it stood before any re-split (commit 4d5843c), and
 * the current file matches it. When a lesson's words really change (new wording, a clinician's
 * edit), update its fingerprint in the same pull request and say why there.
 */
const lessonsDir = fileURLToPath(new URL("../../../content/lessons/", import.meta.url));

/** Settings that are not words a caregiver reads. */
const NOT_WORDS = new Set([
  "id",
  "version",
  "order",
  "code",
  "minutes",
  "illustration",
  "status",
  "pathways",
  "opensAfter",
  "type",
  "picture",
  "right",
  "photo",
  "src",
]);

/** Every caregiver string in a lesson file, one per paragraph, sorted. */
function caregiverWords(source: string): string[] {
  const match = /^---\n([\s\S]*?)\n---\n?([\s\S]*)$/.exec(source);
  if (!match) throw new Error("no settings block");
  const out: string[] = [];
  const walk = (value: unknown) => {
    if (typeof value === "string") {
      // A paragraph cut into short lines reads as the same sentences joined (short-lines.ts).
      out.push(...paragraphsOf(value).map(asProse));
    } else if (Array.isArray(value)) {
      value.forEach(walk);
    } else if (value && typeof value === "object") {
      for (const [key, inner] of Object.entries(value)) if (!NOT_WORDS.has(key)) walk(inner);
    }
  };
  walk(parse(match[1] ?? ""));
  walk(match[2] ?? "");
  return out.sort();
}

const fingerprint = (source: string) =>
  createHash("sha256").update(caregiverWords(source).join("\n")).digest("hex");

const REVIEWED_WORDS: Record<string, string> = {
  "what-counts-as-tummy-time": "807c95d3d04c94ef0c330bb39e70e87228eb3e0aecf964b8593084bccac041b8",
  "why-tummy-time": "0c685daa0d1a1eb4142aeb509b84f96e1649ff6827133dbcef3ce163e2e2b547",
  // Dropped the "(Placeholder: ...)" note from the care-team gaps; the gap box marks them (demo polish).
  "when-to-begin": "50a912551d1e835c848032615479d361093c52b302438ce77d6bfd95c4ddead5",
  "safe-setup": "a14e5a1f51a320bce64f4d1c506d5e73fa11daea8bdaf0705337dec5df0b8673",
  "when-and-how-long": "a2e521df7f16c5470c6957ea8e2b22d24e7c62425d5697a5d7d24082a935eb9a",
  "fit-it-into-your-day": "883424f2058e2d60b4a5f71117458ccd64e70ba0c4690f95d59b19a2371a2f93",
  // Same change as when-to-begin: the placeholder note left the care-team gap.
  "different-starting-points": "350562f7f2d556af17cdf9f66848b020896ab369476e869a104d5405fe305c45",
  "corrected-age": "a0a291e04dad708d435a84e7435708d1c98e452cd22865a2c856d5b084e8ebf5",
  "positions-to-try": "c3a69af22201c0bafb372adad06eff692057fe1189aa46ef1b554bde32ba088e",
  "when-baby-cries": "80e6ea2eff7adda0bec6a665916455ffa4f13d9c235e49298b4a66d3042aa235",
  "tubes-and-oxygen": "620605b51a84f576209665634e57ec5006f8d3f58188834cd8e1e1eb2e3e4460",
};

describe("re-split lessons keep their words", () => {
  it.each(Object.entries(REVIEWED_WORDS))("%s has the same caregiver words", (id, expected) => {
    expect(fingerprint(readFileSync(`${lessonsDir}${id}.md`, "utf8"))).toBe(expected);
  });

  it("moving a sentence to another screen keeps the fingerprint; changing a word does not", () => {
    const a =
      "---\nid: x\nscreens:\n  - type: learn\n    text: One.\n  - type: learn\n    text: Two.\n---\n";
    const moved =
      "---\nid: x\nscreens:\n  - type: learn\n    text: Two.\n  - type: learn\n    text: One.\n---\n";
    const changed =
      "---\nid: x\nscreens:\n  - type: learn\n    text: One.\n  - type: learn\n    text: Too.\n---\n";
    expect(fingerprint(moved)).toBe(fingerprint(a));
    expect(fingerprint(changed)).not.toBe(fingerprint(a));
    // Body paragraphs and settings text count the same, so moving the body onto screens is layout.
    expect(caregiverWords("---\nid: x\n---\n\nOne.\n\nTwo.\n")).toEqual(["One.", "Two."]);
  });
});

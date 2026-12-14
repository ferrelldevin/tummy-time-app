import { parseWordListSignOffsFile } from "@tummy/shared";
import source from "../../../../content/word-list-signoffs.json?raw";

// The sign-offs for words that live in the word list (ADR 0019), bundled at build time. The file
// is checked by `pnpm test`. If it ever fails to load here, everything counts as not approved.
const parsed = parseWordListSignOffsFile(source);

/** Whether a clinician has signed off this word-list group. */
export function wordListApproved(group: "baby-crying" | "every-lesson"): boolean {
  return parsed.ok && parsed.value[group].status === "approved";
}

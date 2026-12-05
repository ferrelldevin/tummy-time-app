import { z } from "zod";
import { EnvError } from "../env.js";

/**
 * The study switch (Block 10, ADR 0012). The study is on only when BOTH are set:
 *
 * - STUDY_ENABLED=true
 * - STUDY_IRB_APPROVAL=<the approval's reference, for example the IRB protocol number>
 *
 * Anything else, including either one alone, leaves it off. Off is the default, and while it is
 * off the API stores no research data at all. Turning it on is Devin's decision, recorded in the
 * runbook with the approval, and only after the IRB approves the study.
 */
export interface StudySettings {
  enabled: boolean;
}

export const STUDY_OFF: StudySettings = { enabled: false };

const schema = z.object({
  STUDY_ENABLED: z.enum(["true", "false", ""]).optional(),
  STUDY_IRB_APPROVAL: z.string().trim().max(100).optional(),
});

export function loadStudySettings(
  source: Record<string, string | undefined> = process.env,
): StudySettings & { warning?: string } {
  const result = schema.safeParse(source);
  if (!result.success) {
    throw new EnvError(
      'The API cannot start: STUDY_ENABLED must be "true", "false" or left out, and ' +
        "STUDY_IRB_APPROVAL at most 100 characters.",
    );
  }
  const on = result.data.STUDY_ENABLED === "true";
  const approval = result.data.STUDY_IRB_APPROVAL ?? "";
  if (on && approval === "") {
    return {
      enabled: false,
      warning:
        "STUDY_ENABLED is true but STUDY_IRB_APPROVAL is empty, so the study stays OFF. " +
        "See docs/runbook.md, 'Turning the study on'.",
    };
  }
  return { enabled: on };
}

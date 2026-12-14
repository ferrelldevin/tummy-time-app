import { z } from "./zod.js";
import { relationshipChoices } from "./events.js";

/**
 * Who is using the family, and who logged each tummy time (ADR 0015, docs/data-map.md).
 *
 * Each person who uses a family gets one caregiver row: the owner, and each helper who used the
 * family code. A row holds a first name or nickname and who they are to the baby, nothing else.
 * The relationship list is the study's own (events.ts), so the two can never drift apart.
 */

/** The longest first name or nickname, in code points. The database has the same check. */
export const CAREGIVER_NAME_MAX = 40;

/**
 * The most helpers (caregivers not tied to the owner sign-in) one family can have. Stops a script
 * from filling the table. The owner's own row is not counted, so a full family never locks the
 * owner out of the log: a family holds at most CAREGIVERS_MAX + 1 rows.
 */
export const CAREGIVERS_MAX = 20;

/** Who they are to the baby. The same six choices as the study's consent screen. */
export const caregiverRelationships = relationshipChoices;
export type CaregiverRelationship = (typeof caregiverRelationships)[number];

/** Length in code points, so a name with accents or emoji counts the way a person sees it. */
export function caregiverNameLength(value: string): number {
  return value.match(/./gsu)?.length ?? 0;
}

/**
 * No control characters, no line breaks, and none of the invisible characters that can hide or
 * reorder what a name shows: a name is one short line that reads the way it looks.
 * - \p{Cc} control characters, \p{Zl} and \p{Zp} line and paragraph breaks.
 * - Direction controls: U+061C, U+200E, U+200F, U+202A to U+202E, U+2066 to U+2069.
 * - U+FEFF (byte order mark) and U+2060 to U+2064 (word joiner and invisible operators).
 * Zero-width non-joiner and joiner (U+200C, U+200D) are allowed: names in Persian and Indic
 * scripts, and some emoji, need them to be spelled right.
 */
const NAME_CHARACTERS =
  /^[^\p{Cc}\p{Zl}\p{Zp}\u061C\u200E\u200F\u202A-\u202E\u2066-\u2069\uFEFF\u2060-\u2064]+$/u;

/** True when a name, already trimmed, is one the server takes. */
export function isAllowedCaregiverName(value: string): boolean {
  const length = caregiverNameLength(value);
  return length >= 1 && length <= CAREGIVER_NAME_MAX && NAME_CHARACTERS.test(value);
}

/** A first name or nickname, as typed. Spaces at either end are dropped. */
export const caregiverNameSchema = z
  .string()
  .max(CAREGIVER_NAME_MAX * 4)
  .transform((value) => value.trim().normalize("NFC"))
  .refine(isAllowedCaregiverName);

export const caregiverIdSchema = z.uuid();

/** One caregiver as the API sends it about the person using this phone. */
export const caregiverSchema = z.strictObject({
  id: caregiverIdSchema,
  name: z
    .string()
    .min(1)
    .max(CAREGIVER_NAME_MAX * 4),
  relationship: z.enum(caregiverRelationships),
  /** The family's owner (tied to the owner sign-in). A code session can never pick this row. */
  isOwner: z.boolean(),
  /** Finished the short start: the basics and how to log. */
  basicsDone: z.boolean(),
});
export type Caregiver = z.infer<typeof caregiverSchema>;

/**
 * One caregiver in the family list. Whether someone had the basics is part of the owner's view
 * ("Who is logging", docs/data-map.md): a helper in a family with an owner gets it for their own
 * row only, and null for everyone else.
 */
export const caregiverListItemSchema = caregiverSchema.extend({
  basicsDone: z.boolean().nullable(),
});
export type CaregiverListItem = z.infer<typeof caregiverListItemSchema>;

/** GET /api/caregivers: everyone in the family, oldest first. The helpers and the owner. */
export const caregiversResponseSchema = z.strictObject({
  caregivers: z.array(caregiverListItemSchema).max(CAREGIVERS_MAX + 1),
});
export type CaregiversResponse = z.infer<typeof caregiversResponseSchema>;

/** POST /api/caregivers: "I'm new here". Makes a row and ties this session to it. */
export const addCaregiverBodySchema = z.strictObject({
  name: caregiverNameSchema,
  relationship: z.enum(caregiverRelationships),
});

/** POST /api/caregivers/:id/choose: "That's me", on a phone used before by the same person. */
export const caregiverParamsSchema = z.strictObject({ id: caregiverIdSchema });

/** POST /api/caregivers/me/basics-done: answers this session's caregiver. */
export const caregiverResponseSchema = caregiverSchema;

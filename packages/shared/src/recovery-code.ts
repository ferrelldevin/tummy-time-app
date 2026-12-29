/**
 * The family's one-time recovery code (ADR 0025): a way back in for a family that signs in with
 * the family code and PIN alone and has lost one of them. Shared by the web app and the API so
 * both read a code the same way. The API makes the codes; nothing here is secret.
 */
import { FAMILY_CODE_ALPHABET, normalizeFamilyCode } from "./family-code.js";

/**
 * 24 characters from the same 31-character alphabet as the family code (no look-alikes):
 * 24 x log2(31) = about 118.9 bits. NIST SP 800-63B-4 lets a look-up secret of at least 112 bits
 * be kept as a plain approved hash, so the server can find the family from the code alone.
 */
export const RECOVERY_CODE_LENGTH = 24;
export const RECOVERY_CODE_GROUP = 4;

/** Longest input accepted before normalizing: 24 characters plus spacing and dashes. */
export const RECOVERY_CODE_INPUT_MAX = 80;

const WELL_FORMED = new RegExp(`^[${FAMILY_CODE_ALPHABET}]{${String(RECOVERY_CODE_LENGTH)}}$`);

/** Spaces and dashes removed, letters made uppercase: the same rule as the family code. */
export function normalizeRecoveryCode(input: string): string {
  return normalizeFamilyCode(input);
}

/** True when a normalized code has the right length and only allowed characters. */
export function isWellFormedRecoveryCode(normalized: string): boolean {
  return WELL_FORMED.test(normalized);
}

/** Six groups of four, with dashes, for showing on screen and for copying. */
export function formatRecoveryCode(normalized: string): string {
  const groups: string[] = [];
  for (let i = 0; i < normalized.length; i += RECOVERY_CODE_GROUP) {
    groups.push(normalized.slice(i, i + RECOVERY_CODE_GROUP));
  }
  return groups.join("-");
}

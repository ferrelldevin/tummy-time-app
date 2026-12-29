import { randomInt } from "node:crypto";
import {
  FAMILY_CODE_ALPHABET,
  RECOVERY_CODE_LENGTH,
  formatRecoveryCode,
  isWellFormedRecoveryCode,
  normalizeRecoveryCode,
} from "@tummy/shared";

/**
 * The family's one-time recovery code (ADR 0025). No cryptography is written here: randomInt is
 * Node's own (node:crypto, backed by OpenSSL), and the keyed hash is recoveryLookup in keys.ts.
 */

export interface NewRecoveryCode {
  /** 24 characters, no spacing: what the lookup is made from. Never stored. */
  normalized: string;
  /** Six groups of four with dashes: what the family sees once. Never stored or logged. */
  shown: string;
}

/**
 * A new code: 24 characters from the 31-character alphabet, from the system's secure random
 * source. crypto.randomInt draws each character evenly (it rejects and redraws values that would
 * make some characters likelier), so there is no modulo bias.
 */
export function generateRecoveryCode(): NewRecoveryCode {
  let normalized = "";
  for (let i = 0; i < RECOVERY_CODE_LENGTH; i += 1) {
    normalized += FAMILY_CODE_ALPHABET.charAt(randomInt(FAMILY_CODE_ALPHABET.length));
  }
  return { normalized, shown: formatRecoveryCode(normalized) };
}

/** Normalizes what was typed. Returns null when it cannot be a recovery code at all. */
export function readRecoveryCode(input: string): string | null {
  const normalized = normalizeRecoveryCode(input);
  return isWellFormedRecoveryCode(normalized) ? normalized : null;
}

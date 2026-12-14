import { PASSWORD_MAX_LENGTH, PASSWORD_MIN_LENGTH, passwordLength } from "@tummy/shared";
import { COMMON_LONG_PASSWORDS } from "./common-passwords.js";
import { normalizeEmail } from "./keys.js";

/**
 * Which passwords the API refuses (ADR 0014; NIST SP 800-63B-4 section 3.1.1.2). The rules
 * NIST asks for, and nothing more: no "one capital letter and one symbol", which only makes
 * passwords harder to remember, not harder to guess.
 *
 * - fewer than 15 or more than 128 characters (code points);
 * - on the list of common long passwords (src/auth/common-passwords.ts);
 * - one character over and over ("aaaaaaaaaaaaaaa");
 * - built on the app's own name, or on the email it goes with.
 *
 * Compared in lower case, spaces removed, so "Tummy Time 2026 Tummy" counts as the app's name.
 */

const COMMON = new Set(COMMON_LONG_PASSWORDS.split("\n"));

/** Names of the app and the lab. Lower case, no spaces. */
const SERVICE_WORDS = ["tummytime", "teletummy", "handsonlab"];

/** The form two passwords are compared in. */
function plain(value: string): string {
  return value.normalize("NFC").toLowerCase().replace(/\s+/gu, "");
}

export function isWeakPassword(password: string, email?: string): boolean {
  const length = passwordLength(password);
  if (length < PASSWORD_MIN_LENGTH || length > PASSWORD_MAX_LENGTH) {
    return true;
  }
  const lowered = password.normalize("NFC").toLowerCase();
  if (COMMON.has(lowered) || COMMON.has(plain(password))) {
    return true;
  }
  const squashed = plain(password);
  if (new Set(squashed).size <= 1) {
    return true;
  }
  if (SERVICE_WORDS.some((word) => squashed.includes(word))) {
    return true;
  }
  if (email !== undefined) {
    const address = normalizeEmail(email);
    const local = address.split("@")[0] ?? "";
    if (squashed.includes(address) || (local.length >= 4 && squashed.includes(local))) {
      return true;
    }
  }
  return false;
}

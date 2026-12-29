import { z } from "./zod.js";
import { FAMILY_CODE_INPUT_MAX, PIN_PATTERN } from "./family-code.js";
import { RECOVERY_CODE_INPUT_MAX } from "./recovery-code.js";

/**
 * Request and answer shapes for sign-in, sign-up and the account (Block 4). The API checks every
 * request and answer against these; the web app reads answers with them.
 */

export const authMethods = ["family-code-pin", "dev-fake"] as const;
export type AuthMethod = (typeof authMethods)[number];

const pin = z.string().regex(PIN_PATTERN);
const familyCode = z.string().min(1).max(FAMILY_CODE_INPUT_MAX);

/** Answer to sign-up/start and sign-in/start: which method this server uses. */
export const authStartResponseSchema = z.strictObject({ method: z.enum(authMethods) });

/** family-code-pin: sign-up chooses a PIN; the server makes the family code. */
export const signUpFinishBodySchema = z.strictObject({ pin });
/** family-code-pin: sign-in takes the code (with or without spaces and dashes) and the PIN. */
export const signInFinishBodySchema = z.strictObject({ familyCode, pin });

/** dev-fake (development and test only): sign in with the family code alone. */
export const devFakeSignInFinishBodySchema = z.strictObject({ familyCode });

/**
 * Sent once, right after sign-up. The family code is three groups of four; the recovery code
 * (ADR 0025) is six groups of four, and only the family-code-pin method makes one. Neither is
 * stored in a readable form or logged.
 */
export const signUpFinishResponseSchema = z.strictObject({
  familyCode: z.string(),
  recoveryCode: z.string().optional(),
});
export const signInFinishResponseSchema = z.strictObject({ signedIn: z.literal(true) });
export const signedOutResponseSchema = z.strictObject({ signedOut: z.literal(true) });

const recoveryCode = z.string().min(1).max(RECOVERY_CODE_INPUT_MAX);

/**
 * POST /api/auth/recover (ADR 0025): the recovery code and a new PIN. Works only for a family
 * with no owner. On success the family is signed in on this phone, every other phone is signed
 * out, and the answer carries the family code and a new recovery code. The old one stops working.
 */
export const recoverBodySchema = z.strictObject({ recoveryCode, pin });
export const recoverResponseSchema = z.strictObject({
  familyCode: z.string(),
  recoveryCode: z.string(),
});

/** POST /api/auth/recovery-code: a signed-in family makes a new code. The PIN says it is them. */
export const newRecoveryCodeBodySchema = z.strictObject({ pin });
export const newRecoveryCodeResponseSchema = z.strictObject({ recoveryCode: z.string() });

/** GET /api/me and DELETE /api/me moved to owner.ts with ADR 0014. */

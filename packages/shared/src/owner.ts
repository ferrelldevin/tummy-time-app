import { z } from "./zod.js";
import { PIN_PATTERN } from "./family-code.js";
import { caregiverSchema } from "./caregivers.js";

/**
 * The owner sign-in and the shared family code (ADR 0014, Block 11). The API checks every request
 * and answer against these; the web app and the demo's pretend server read them too.
 *
 * - The owner signs in with an email and password, or with a "sign in with" provider.
 * - Helpers sign in with the family code and PIN (src/auth.ts). They cannot change the family.
 * - A family with no owner yet (every family made before ADR 0014) works as before.
 */

/** Passwords: at least 15 characters, at most 128 (NIST SP 800-63B-4 section 3.1.1.2). */
export const PASSWORD_MIN_LENGTH = 15;
export const PASSWORD_MAX_LENGTH = 128;
/** RFC 5321 caps a mail path at 256 characters, so an address is at most 254. */
export const EMAIL_MAX_LENGTH = 254;

/** The "sign in with" providers the code knows. Each is off until the server is configured. */
export const signInProviders = ["google", "microsoft"] as const;
export type SignInProvider = (typeof signInProviders)[number];

/** What a session may do, worked out on the server for every request (ADR 0014). */
export const familyRoles = ["owner", "helper", "family"] as const;
export type FamilyRole = (typeof familyRoles)[number];

/**
 * A light check only: one @, something on each side, no spaces. Whether an address works is
 * only known by mailing it, which needs a mail service (ADR 0014).
 */
const email = z
  .string()
  .trim()
  .min(3)
  .max(EMAIL_MAX_LENGTH)
  .regex(/^[^\s@]+@[^\s@]+$/u);

/**
 * Length in Unicode code points, as NIST counts it: a letter with an accent typed as one
 * character counts once, whatever its size in UTF-16.
 */
export function passwordLength(value: string): number {
  // Each match of "." with the u flag is one code point; s lets it match line breaks too.
  return value.match(/./gsu)?.length ?? 0;
}

const password = z.string().refine((value) => {
  const length = passwordLength(value);
  return length >= PASSWORD_MIN_LENGTH && length <= PASSWORD_MAX_LENGTH;
});

const pin = z.string().regex(PIN_PATTERN);

/** GET /api/auth/options: which ways in this server offers. Needs no sign-in. */
export const authOptionsResponseSchema = z.strictObject({
  emailPassword: z.literal(true),
  providers: z.array(z.enum(signInProviders)),
  /** False until a mail service is configured: then "Forgot password" says to ask the team. */
  passwordReset: z.boolean(),
});
export type AuthOptions = z.infer<typeof authOptionsResponseSchema>;

/** POST /api/auth/owner/sign-up: a new family, owned by this email and password. */
export const ownerSignUpBodySchema = z.strictObject({ email, password });
/** The family code, shown now and again on the "Share with a caregiver" screen. */
export const ownerSignUpResponseSchema = z.strictObject({ familyCode: z.string() });

/** POST /api/auth/owner/sign-in. Answers like sign-in/finish. */
export const ownerSignInBodySchema = z.strictObject({ email, password });

/**
 * POST /api/auth/owner/add: a family with no owner gets one (from a family-code session). The
 * family PIN is asked again, as it is to delete the family: the new owner can do everything, so
 * a phone left signed in must not be enough to take the family over.
 */
export const ownerAddBodySchema = z.strictObject({ email, password, pin });
export const ownerAddResponseSchema = z.strictObject({ ownerAdded: z.literal(true) });

/** POST /api/auth/password/forgot. The same answer whether or not the email has a login. */
export const passwordForgotBodySchema = z.strictObject({ email });
export const passwordForgotResponseSchema = z.strictObject({ sent: z.literal(true) });

/** POST /api/auth/password/reset, with the token from the emailed link. */
export const passwordResetBodySchema = z.strictObject({
  token: z.string().regex(/^[A-Za-z0-9_-]{43}$/),
  password,
});
export const passwordResetResponseSchema = z.strictObject({ reset: z.literal(true) });

/** POST /api/me/password (owner only). Other phones signed in as the owner are signed out. */
export const passwordChangeBodySchema = z.strictObject({
  currentPassword: z
    .string()
    .min(1)
    .max(PASSWORD_MAX_LENGTH * 4),
  newPassword: password,
});
export const passwordChangeResponseSchema = z.strictObject({ changed: z.literal(true) });

/** GET /api/family/code (owner only). Null for a family made before the code was kept. */
export const familyCodeResponseSchema = z.strictObject({ familyCode: z.string().nullable() });

/**
 * The owner's password, to confirm a change to the family's ways in (ADR 0018). Optional: within
 * 10 minutes of signing in it is not asked; after that the API answers "password_needed", or
 * "sign_in_again" for an owner with no password (provider only).
 */
const confirmPassword = z
  .string()
  .min(1)
  .max(PASSWORD_MAX_LENGTH * 4)
  .optional();

/** POST /api/family/pin (owner only): turn on sharing, or change the PIN. */
export const familyPinBodySchema = z.strictObject({ pin, password: confirmPassword });
export const familyPinResponseSchema = z.strictObject({ pinSet: z.literal(true) });

/** POST /api/family/code/rotate (owner only). Every helper phone is signed out. */
export const familyCodeRotateBodySchema = z.strictObject({ password: confirmPassword });
export const familyCodeRotateResponseSchema = z.strictObject({ familyCode: z.string() });

/**
 * POST /api/auth/providers/:provider/link (owner only, ADR 0018): starts adding a "sign in with"
 * provider to the owner's login. A POST, so the password never goes in an address; the answer is
 * where to send the phone, and the round-trip cookie is set with it.
 */
export const providerLinkBodySchema = z.strictObject({ password: confirmPassword });
export const providerLinkResponseSchema = z.strictObject({ location: z.string().min(1) });

/** GET /api/me, from ADR 0014 on. */
export const meResponseSchema = z.strictObject({
  signedIn: z.literal(true),
  /** How many phones (sessions) are signed in to this family now, this one included. */
  phonesSignedIn: z.number().int().min(1),
  role: z.enum(familyRoles),
  /** Phones signed in with the family code (helpers, or everyone in a family with no owner). */
  codePhones: z.number().int().min(0),
  /** Whether a PIN is set, so the family code opens anything. */
  pinSet: z.boolean(),
  /**
   * Whether this family has a recovery code that works (ADR 0025). Only families with no owner
   * have one; it is false for owners and helpers.
   */
  recoveryCode: z.boolean(),
  /** The owner's own ways in. Only sent to the owner; null for everyone else. */
  ownerSignIn: z
    .strictObject({
      email: z.boolean(),
      providers: z.array(z.enum(signInProviders)),
    })
    .nullable(),
  /**
   * Who is using this phone (ADR 0015). Null until they pick or add themselves, and then the app
   * asks "Who is using this phone?" before the log.
   */
  caregiver: caregiverSchema.nullable(),
});
export type MeResponse = z.infer<typeof meResponseSchema>;

/**
 * DELETE /api/me. The owner gives their password; an owner with no password (provider only)
 * sends an empty body and must have signed in within the last 10 minutes; a family with no owner
 * gives the PIN, as before. Helpers cannot delete the family. One object with two optional
 * fields, because every route body is one strict object (apps/api/src/http/api-rules.ts).
 */
export const deleteMeBodySchema = z.strictObject({
  pin: pin.optional(),
  password: z
    .string()
    .min(1)
    .max(PASSWORD_MAX_LENGTH * 4)
    .optional(),
});
export const deleteMeResponseSchema = z.strictObject({ deleted: z.literal(true) });

/**
 * "Sign in with" round trip: GET /api/auth/providers/:provider/start?mode=… . Only a sign-in
 * starts here; mode=link is answered "not allowed", because linking starts with the POST above.
 */
export const providerStartQuerySchema = z.strictObject({
  /**
   * "again": the owner signing in again to the family already on this phone (ADR 0018). It
   * needs that owner's session, and only the same login may come back.
   */
  mode: z.enum(["sign-in", "link", "again"]).default("sign-in"),
});
export const providerParamsSchema = z.strictObject({ provider: z.enum(signInProviders) });

/**
 * Where the callback sends the phone, as `?signin=<result>` on the web app's address. The web app
 * shows its own words for each.
 */
export const providerResults = [
  "signed-in",
  "new-family",
  "linked",
  "failed",
  "already-linked",
  "not-allowed",
  "signed-in-again",
  "other-account",
] as const;
export type ProviderResult = (typeof providerResults)[number];

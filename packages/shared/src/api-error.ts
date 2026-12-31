import { z } from "./zod.js";

/**
 * Every error the API sends has this one shape: { "error": { "code", "message" } }.
 * The web app shows its own words for each code from the string catalog; `message` is a plain
 * fallback and never carries internal details.
 */
export const apiErrorCodes = [
  "bad_request",
  "not_found",
  "payload_too_large",
  "unsupported_media_type",
  "rate_limited",
  "internal_error",
  // Block 4: sign-in and sessions.
  "unauthorized",
  "forbidden",
  "sign_in_failed",
  "account_locked",
  "weak_pin",
  // Block 11 (ADR 0014): the owner sign-in and family sharing.
  "weak_password",
  "email_taken",
  "invalid_link",
  "not_available",
  "sign_in_again",
  // ADR 0018: confirm it is the owner before changing the family's ways in.
  "password_needed",
  // ADR 0015: caregivers in a shared family.
  "too_many_caregivers",
  // ADR 0016: an edit (PUT with If-Match: *) of an entry that is not live for this account.
  "precondition_failed",
  // ADR 0026: baby profiles.
  "too_many_babies",
  "icon_taken",
] as const;

export type ApiErrorCode = (typeof apiErrorCodes)[number];

export const apiErrorSchema = z.strictObject({
  error: z.strictObject({
    code: z.enum(apiErrorCodes),
    message: z.string().min(1),
  }),
});

export type ApiErrorBody = z.infer<typeof apiErrorSchema>;

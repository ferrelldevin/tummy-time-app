import { createCipheriv, createDecipheriv, createHmac, hkdfSync, randomBytes } from "node:crypto";

/**
 * Keys made from CODE_LOOKUP_SECRET, and what they protect (ADR 0014). No cryptography is
 * written here: HKDF, HMAC and AES-256-GCM are Node's own (node:crypto, backed by OpenSSL).
 *
 * One secret, several keys: HKDF-SHA-256 makes a separate key for each job from the one secret,
 * with a fixed label for each, so a value made with one key says nothing about another. There is
 * no new secret to set. The family code lookup keeps using the secret directly (ADR 0003), so
 * codes made before ADR 0014 still work.
 */

export interface DerivedKeys {
  /** HMAC key for logins.email_lookup. */
  email: Buffer;
  /** HMAC key for login_identities.subject_lookup. */
  subject: Buffer;
  /** AES-256-GCM key for accounts.code_encrypted. */
  code: Buffer;
  /** HMAC key that signs the short-lived "sign in with" cookie (src/auth/oidc.ts). */
  oidcCookie: Buffer;
  /** HMAC key for accounts.recovery_lookup (ADR 0025). */
  recovery: Buffer;
}

function derive(secret: Buffer, label: string): Buffer {
  return Buffer.from(hkdfSync("sha256", secret, Buffer.alloc(0), label, 32));
}

export function deriveKeys(secret: Buffer): DerivedKeys {
  return {
    email: derive(secret, "tummy-time/email-lookup/v1"),
    subject: derive(secret, "tummy-time/provider-subject-lookup/v1"),
    code: derive(secret, "tummy-time/family-code-encryption/v1"),
    oidcCookie: derive(secret, "tummy-time/oidc-cookie/v1"),
    recovery: derive(secret, "tummy-time/recovery-code-lookup/v1"),
  };
}

/**
 * The one form an email is compared in: spaces at the ends removed, Unicode NFC, lower case.
 * Lower-casing the part before the @ is not what the mail standard says, but almost every mail
 * service treats it that way, and it stops "Sam@" and "sam@" becoming two families.
 */
export function normalizeEmail(email: string): string {
  return email.trim().normalize("NFC").toLowerCase();
}

function hmacHex(key: Buffer, value: string): string {
  return createHmac("sha256", key).update(value, "utf8").digest("hex");
}

/** logins.email_lookup. The address itself is never stored. */
export function emailLookup(keys: DerivedKeys, email: string): string {
  return hmacHex(keys.email, normalizeEmail(email));
}

/**
 * accounts.recovery_lookup (ADR 0025): the keyed hash of a normalized recovery code. The code has
 * about 119 bits, more than the 112 NIST SP 800-63B-4 asks before a look-up secret may be kept as
 * a plain approved hash, so the same code always gives the same value and the family can be found
 * from the code alone. The key means a stolen database does not let anyone test guesses either.
 */
export function recoveryLookup(keys: DerivedKeys, normalizedCode: string): string {
  return hmacHex(keys.recovery, normalizedCode);
}

/**
 * login_identities.subject_lookup: the provider's number for the person, with the issuer, so the
 * same number from two issuers never matches. The number itself is never stored.
 */
export function subjectLookup(
  keys: DerivedKeys,
  provider: string,
  issuer: string,
  subject: string,
): string {
  // JSON keeps the three parts apart: no value can contain the separator unescaped.
  return hmacHex(keys.subject, JSON.stringify([provider, issuer, subject]));
}

const VERSION = "v1";
const NONCE_BYTES = 12;
const TAG_BYTES = 16;

/**
 * accounts.code_encrypted: the family code, so the owner can see it again. AES-256-GCM with a
 * fresh random 96-bit nonce each time. The account's ID is bound in as additional data, so a
 * value copied onto another account's row does not open.
 */
export function encryptCode(keys: DerivedKeys, accountId: string, code: string): string {
  const nonce = randomBytes(NONCE_BYTES);
  const cipher = createCipheriv("aes-256-gcm", keys.code, nonce, { authTagLength: TAG_BYTES });
  cipher.setAAD(Buffer.from(accountId, "utf8"));
  const sealed = Buffer.concat([cipher.update(code, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return [VERSION, nonce, sealed, tag]
    .map((part) => (typeof part === "string" ? part : part.toString("base64url")))
    .join(".");
}

/** The code back, or null if the value is damaged, from another account, or another key. */
export function decryptCode(keys: DerivedKeys, accountId: string, stored: string): string | null {
  const [version, nonce, sealed, tag, ...rest] = stored.split(".");
  if (version !== VERSION || !nonce || !sealed || !tag || rest.length > 0) {
    return null;
  }
  try {
    const decipher = createDecipheriv("aes-256-gcm", keys.code, Buffer.from(nonce, "base64url"), {
      authTagLength: TAG_BYTES,
    });
    decipher.setAAD(Buffer.from(accountId, "utf8"));
    decipher.setAuthTag(Buffer.from(tag, "base64url"));
    return Buffer.concat([
      decipher.update(Buffer.from(sealed, "base64url")),
      decipher.final(),
    ]).toString("utf8");
  } catch {
    return null;
  }
}

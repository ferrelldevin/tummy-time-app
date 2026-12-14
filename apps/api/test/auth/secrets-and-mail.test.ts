import nodemailer from "nodemailer";
import { describe, expect, it } from "vitest";
import { smtpTransportOptions } from "../../src/auth/mail.js";
import { createPinHasher, normalizeSecret } from "../../src/auth/pin-hash.js";

/**
 * Two small rules from the Block 11 security review: a secret means the same thing however a
 * keyboard spells its accented letters, and mail to the mail service is always encrypted.
 */
describe("secrets in NFC form", () => {
  // "é" as one character, and as "e" plus a combining accent: two keyboards, one password.
  const composed = "café au lait 42";
  const decomposed = "café au lait 42";

  it("reads the two spellings as one secret, and changes nothing else", () => {
    expect(composed).not.toBe(decomposed);
    expect(normalizeSecret(decomposed)).toBe(composed);
    // No cut-off, no trimming, no lower-casing.
    expect(normalizeSecret("  Mixed CASE  ")).toBe("  Mixed CASE  ");
    expect(normalizeSecret("123456")).toBe("123456");
  });

  it("verifies a secret set on one keyboard when typed on the other", async () => {
    const hasher = await createPinHasher();
    const hash = await hasher.hash(decomposed);
    expect(await hasher.verify(hash, composed)).toBe(true);
    expect(await hasher.verify(await hasher.hash(composed), decomposed)).toBe(true);
    expect(await hasher.verify(hash, "cafe au lait 42")).toBe(false);
  });
});

describe("mail encryption", () => {
  function transportOptions(smtpUrl: string): Record<string, unknown> {
    const transport = nodemailer.createTransport(smtpTransportOptions(smtpUrl));
    const options = (transport.transporter as unknown as { options: Record<string, unknown> })
      .options;
    transport.close();
    return options;
  }

  it("requires STARTTLS on smtp:// so a reset link never goes out unencrypted", () => {
    const options = transportOptions("smtp://made-up-user:made-up-pass@mail.example.test:587");
    expect(options.requireTLS).toBe(true);
    expect(options.secure).toBe(false);
    expect(options.host).toBe("mail.example.test");
  });

  it("keeps smtps:// encrypted from the start", () => {
    const options = transportOptions("smtps://mail.example.test:465");
    expect(options.secure).toBe(true);
    expect(options.requireTLS).toBe(true);
  });
});

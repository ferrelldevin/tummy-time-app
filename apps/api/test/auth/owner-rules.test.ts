import { randomBytes, randomUUID } from "node:crypto";
import { afterAll, describe, expect, it } from "vitest";
import { buildApp } from "../../src/app.js";
import { loadAuthSettings, MICROSOFT_CONSUMERS_ISSUER } from "../../src/auth/config.js";
import {
  decryptCode,
  deriveKeys,
  emailLookup,
  encryptCode,
  normalizeEmail,
  subjectLookup,
} from "../../src/auth/keys.js";
import { isWeakPassword } from "../../src/auth/password-rules.js";
import { defineRoute, redirectResponse } from "../../src/http/api-rules.js";
import { TEST_ORIGIN } from "../same-site.js";

/** The pieces of the owner sign-in (ADR 0014) that need no database. Every value is made up. */

const secret = randomBytes(32);
const keys = deriveKeys(secret);

describe("keys derived from the one server secret", () => {
  it("are separate keys for each use, and the same secret always gives the same keys", () => {
    const all = [keys.email, keys.subject, keys.code, keys.oidcCookie].map((k) =>
      k.toString("hex"),
    );
    expect(new Set(all).size).toBe(4);
    expect(all).not.toContain(secret.toString("hex"));
    expect(deriveKeys(secret).email.equals(keys.email)).toBe(true);
    expect(deriveKeys(randomBytes(32)).email.equals(keys.email)).toBe(false);
  });

  it("look an email up by a keyed hash that ignores case and outer spaces", () => {
    const lookup = emailLookup(keys, "Someone@Example.test");
    expect(lookup).toMatch(/^[0-9a-f]{64}$/);
    expect(emailLookup(keys, "  someone@example.test ")).toBe(lookup);
    expect(emailLookup(keys, "someone2@example.test")).not.toBe(lookup);
    expect(emailLookup(deriveKeys(randomBytes(32)), "someone@example.test")).not.toBe(lookup);
    expect(normalizeEmail(" A@B.test ")).toBe("a@b.test");
  });

  it("keep a provider's account number apart per provider and issuer", () => {
    const a = subjectLookup(keys, "google", "https://accounts.google.com", "1234");
    expect(a).toMatch(/^[0-9a-f]{64}$/);
    expect(subjectLookup(keys, "microsoft", "https://accounts.google.com", "1234")).not.toBe(a);
    expect(subjectLookup(keys, "google", "https://other.example.test", "1234")).not.toBe(a);
    expect(subjectLookup(keys, "google", "https://accounts.google.com", "12345")).not.toBe(a);
  });

  it("encrypt the family code so only this family's row can open it", () => {
    const accountId = randomUUID();
    const stored = encryptCode(keys, accountId, "ABCDEFGHJKLM");
    expect(stored).toMatch(/^v1[.][A-Za-z0-9_-]{16}[.][A-Za-z0-9_-]{16,}[.][A-Za-z0-9_-]{22}$/);
    expect(stored).not.toContain("ABCDEFGHJKLM");
    expect(decryptCode(keys, accountId, stored)).toBe("ABCDEFGHJKLM");
    // A fresh nonce each time.
    expect(encryptCode(keys, accountId, "ABCDEFGHJKLM")).not.toBe(stored);
    // Copied to another family's row, or opened with another secret, it does not open.
    expect(decryptCode(keys, randomUUID(), stored)).toBeNull();
    expect(decryptCode(deriveKeys(randomBytes(32)), accountId, stored)).toBeNull();
    // With one character of the encrypted part or the tag changed, it does not open. (Not the
    // tag's last character: its spare padding bits carry no data.)
    const [v, nonce, ct, tag] = stored.split(".") as [string, string, string, string];
    const flip = (part: string) => (part.startsWith("A") ? "B" : "A") + part.slice(1);
    expect(decryptCode(keys, accountId, [v, nonce, flip(ct), tag].join("."))).toBeNull();
    expect(decryptCode(keys, accountId, [v, nonce, ct, flip(tag)].join("."))).toBeNull();
    expect(decryptCode(keys, accountId, [v, flip(nonce), ct, tag].join("."))).toBeNull();
    expect(decryptCode(keys, accountId, "not a stored code")).toBeNull();
  });
});

describe("password rules (NIST SP 800-63B-4: 15 or more characters when a password is used alone)", () => {
  it("accepts a long passphrase", () => {
    expect(isWeakPassword("quiet harbor lantern ninety")).toBe(false);
    expect(isWeakPassword("quiet harbor lantern ninety", "someone@example.test")).toBe(false);
  });

  it("counts characters, not bytes: 15 letters of any script pass, 14 do not", () => {
    expect(isWeakPassword("ねこいぬとりさかなうまうしひつじぶたと")).toBe(false);
    expect(isWeakPassword("abcdefghijklmn")).toBe(true);
    expect(isWeakPassword("x".repeat(129))).toBe(true);
  });

  it.each([
    ["one character repeated", "zzzzzzzzzzzzzzzzzzzz"],
    ["on the list of common long passwords", "passwordpassword"],
    ["the app's name inside", "I love TeleTummy so much"],
    ["the lab's name inside", "hands on lab rules forever"],
  ])("refuses %s", (_label, password) => {
    expect(isWeakPassword(password)).toBe(true);
  });

  it("refuses a password that contains the email or its name part", () => {
    expect(isWeakPassword("someone@example.test", "someone@example.test")).toBe(true);
    expect(isWeakPassword("Someone-likes-long-walks", "someone@example.test")).toBe(true);
    // A name part under four characters is too short to judge by.
    expect(isWeakPassword("abc likes long walks a lot", "abc@example.test")).toBe(false);
  });
});

describe("owner sign-in settings", () => {
  const base = {
    CODE_LOOKUP_SECRET: randomBytes(32).toString("base64"),
    APP_ORIGIN: "https://tummytime.example.org",
  };

  it("leaves mail and every provider off when nothing is set, or set empty", () => {
    for (const env of [
      base,
      { ...base, SMTP_URL: "", MAIL_FROM: "", GOOGLE_CLIENT_ID: "", GOOGLE_CLIENT_SECRET: "" },
    ]) {
      const s = loadAuthSettings(env);
      expect(s.mail).toBeNull();
      expect(s.oidc).toEqual({});
    }
  });

  it("turns each one on when both halves are set; Microsoft defaults to personal accounts", () => {
    const s = loadAuthSettings({
      ...base,
      SMTP_URL: "smtps://user:pass@mail.example.test:465",
      MAIL_FROM: "TeleTummy <no-reply@example.test>",
      GOOGLE_CLIENT_ID: "made-up-google-id",
      GOOGLE_CLIENT_SECRET: "made-up-google-secret",
      MICROSOFT_CLIENT_ID: "made-up-microsoft-id",
      MICROSOFT_CLIENT_SECRET: "made-up-microsoft-secret",
    });
    expect(s.mail?.from).toBe("TeleTummy <no-reply@example.test>");
    expect(s.oidc.google?.issuer).toBe("https://accounts.google.com");
    expect(s.oidc.microsoft?.issuer).toBe(MICROSOFT_CONSUMERS_ISSUER);
  });

  it.each([
    ["SMTP_URL alone", { SMTP_URL: "smtp://mail.example.test" }, /MAIL_FROM is missing/],
    ["GOOGLE_CLIENT_ID alone", { GOOGLE_CLIENT_ID: "x" }, /GOOGLE_CLIENT_SECRET is missing/],
    [
      "MICROSOFT_CLIENT_SECRET alone",
      { MICROSOFT_CLIENT_SECRET: "x" },
      /MICROSOFT_CLIENT_ID is missing/,
    ],
    [
      "SMTP_URL that is not smtp",
      { SMTP_URL: "https://mail.example.test", MAIL_FROM: "a@b.test" },
      /smtp:\/\//,
    ],
    ["MICROSOFT_ISSUER over http", { MICROSOFT_ISSUER: "http://login.example.test" }, /https/],
  ])("refuses %s", (_label, extra, message) => {
    expect(() => loadAuthSettings({ ...base, ...extra })).toThrow(message);
  });

  it.each([
    "ignoreTLS=true",
    "requireTLS=false",
    "secure=false",
    "tls.rejectUnauthorized=false",
    "IgnoreTLS=true",
    "service=Maildev",
    "sendmail=true",
    "jsonTransport=true",
    "proxy=http%3A%2F%2Fproxy.example.test",
  ])("refuses an SMTP_URL with any setting but the harmless ones (%s)", (query) => {
    expect(() =>
      loadAuthSettings({
        ...base,
        SMTP_URL: `smtp://mail.example.test:587?${query}`,
        MAIL_FROM: "a@b.test",
      }),
    ).toThrow(/encryption/);
  });

  it("keeps other mail settings in the address", () => {
    const s = loadAuthSettings({
      ...base,
      SMTP_URL: "smtp://mail.example.test:587?pool=true",
      MAIL_FROM: "a@b.test",
    });
    expect(s.mail?.from).toBe("a@b.test");
  });

  it("never prints a client secret", () => {
    const secretValue = "made-up-secret-that-must-not-print";
    expect(() => loadAuthSettings({ ...base, GOOGLE_CLIENT_SECRET: secretValue })).toThrow(
      expect.objectContaining({ message: expect.not.stringContaining(secretValue) as unknown }),
    );
  });
});

describe("redirect routes", () => {
  it.each([
    ["/sign-in?signin=failed", true],
    ["https://accounts.example.test/authorize?x=1", true],
    ["//evil.example.test/", false],
    ["/\\evil.example.test/", false],
    ["http://insecure.example.test/", false],
    ["http://127.0.0.1:4000/authorize", true],
    ["javascript:alert(1)", false],
    ["sign-in", false],
  ])("%s allowed: %s", (location, allowed) => {
    expect(redirectResponse().safeParse({ location }).success).toBe(allowed);
  });

  const app = buildApp({
    appOrigin: TEST_ORIGIN,
    routes(scope) {
      defineRoute(scope, {
        method: "GET",
        url: "/api/test/go",
        redirect: true,
        response: redirectResponse(),
        handler: () => ({ location: "/sign-in?signin=signed-in" }),
      });
      defineRoute(scope, {
        method: "GET",
        url: "/api/test/go-bad",
        redirect: true,
        response: redirectResponse(),
        // A bug on purpose: an address the schema refuses.
        handler: () => ({ location: "//evil.example.test/" }),
      });
    },
  });
  afterAll(async () => {
    await app.close();
  });

  it("answer 303 with the checked address, and never send a refused one", async () => {
    const ok = await app.inject({ method: "GET", url: "/api/test/go" });
    expect(ok.statusCode).toBe(303);
    expect(ok.headers.location).toBe("/sign-in?signin=signed-in");
    const bad = await app.inject({ method: "GET", url: "/api/test/go-bad" });
    expect(bad.statusCode).toBe(500);
    expect(bad.headers.location).toBeUndefined();
  });
});

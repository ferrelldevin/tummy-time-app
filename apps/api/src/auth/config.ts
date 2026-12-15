import { z } from "zod";
import { authMethods, type AuthMethod } from "@tummy/shared";
import { EnvError } from "../env.js";

/**
 * Sign-in settings, read from the environment only. The API refuses to start when any is wrong.
 *
 * - CODE_LOOKUP_SECRET: the key for the keyed hash of family codes (ADR 0003, threat model #3).
 *   At least 32 random bytes, written in base64. It lives only in the server's environment,
 *   never in the database, the repo or a log. Without it the API cannot find any account, so a
 *   missing or weak value stops the API instead of running with a guessable key.
 * - APP_ORIGIN: the app's own origin, such as https://tummytime.example.org. State-changing
 *   requests must carry exactly this Origin (src/http/security.ts). It is configured, never
 *   worked out from the Host header, because the client controls Host.
 * - AUTH_PROVIDER: family-code-pin (default) or dev-fake. dev-fake is only for development
 *   and test, and the API refuses to start with it anywhere else.
 *
 * From ADR 0014 (the owner sign-in), all optional. Each feature stays off until it is set:
 * - SMTP_URL and MAIL_FROM: the mail service for "forgot password". Both or neither.
 * - GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET: "Sign in with Google". Both or neither.
 * - MICROSOFT_CLIENT_ID and MICROSOFT_CLIENT_SECRET: "Sign in with Microsoft". Both or neither.
 *   MICROSOFT_ISSUER picks which Microsoft accounts may sign in; the default is personal
 *   Microsoft accounts only (the "consumers" issuer).
 */

/** One "sign in with" provider, registered with that provider by the team (ADR 0014). */
export interface OidcProviderSettings {
  issuer: string;
  clientId: string;
  clientSecret: string;
  /** Tests only, for a fake provider on http://127.0.0.1. Never read from the environment. */
  allowInsecureRequests?: boolean;
}

export interface AuthSettings {
  provider: AuthMethod;
  codeLookupSecret: Buffer;
  appOrigin: string;
  nodeEnv: string;
  mail: { smtpUrl: string; from: string } | null;
  oidc: { google?: OidcProviderSettings; microsoft?: OidcProviderSettings };
}

export const GOOGLE_ISSUER = "https://accounts.google.com";
/** Personal Microsoft accounts only. A school or work tenant has its own issuer address. */
export const MICROSOFT_CONSUMERS_ISSUER =
  "https://login.microsoftonline.com/9188040d-6c67-4c5b-b112-36a304b66dad/v2.0";

const MIN_SECRET_BYTES = 32;
/** A random 32-byte key has about 28 different byte values. Fewer than 16 means "not random". */
const MIN_DISTINCT_BYTES = 16;

const LOOPBACK_HOSTS = new Set(["127.0.0.1", "localhost", "[::1]"]);

export function isDevelopmentOrTest(nodeEnv: string | undefined): boolean {
  return nodeEnv === "development" || nodeEnv === "test";
}

const secretSchema = z
  .string()
  .regex(/^[A-Za-z0-9+/_-]+={0,2}$/, "must be base64 (see .env.example for how to make one)")
  .transform((value, ctx) => {
    const bytes = Buffer.from(value, "base64");
    if (bytes.length < MIN_SECRET_BYTES) {
      ctx.addIssue({
        code: "custom",
        message: `must be at least ${String(MIN_SECRET_BYTES)} random bytes (see .env.example)`,
      });
      return z.NEVER;
    }
    if (new Set(bytes).size < MIN_DISTINCT_BYTES) {
      ctx.addIssue({
        code: "custom",
        message: "does not look random (see .env.example for how to make one)",
      });
      return z.NEVER;
    }
    return bytes;
  });

const originSchema = z.string().refine((value) => {
  try {
    const url = new URL(value);
    if (url.origin !== value) return false;
    // https everywhere, except plain http on this machine (development and the test runs).
    return (
      url.protocol === "https:" || (url.protocol === "http:" && LOOPBACK_HOSTS.has(url.hostname))
    );
  } catch {
    return false;
  }
}, "must be an origin such as https://tummytime.example.org: https, no path, no trailing slash (http only for 127.0.0.1 or localhost)");

/** An empty value counts as not set, as in .env.example. */
const optional = <T extends z.ZodType>(schema: T) =>
  z.preprocess((value) => (value === "" ? undefined : value), schema.optional());

const httpsUrl = z.string().refine((value) => {
  try {
    return new URL(value).protocol === "https:";
  } catch {
    return false;
  }
}, "must be an https address");

/** Settings an SMTP_URL may carry (`?pool=true`); anything else is refused at start-up. */
export const SMTP_URL_SETTINGS: ReadonlySet<string> = new Set([
  "pool",
  "maxConnections",
  "maxMessages",
  "connectionTimeout",
  "greetingTimeout",
  "socketTimeout",
  "name",
]);

const smtpUrl = z
  .string()
  .refine((value) => {
    try {
      return ["smtp:", "smtps:"].includes(new URL(value).protocol);
    } catch {
      return false;
    }
  }, "must start with smtp:// or smtps://")
  .refine(
    (value) => {
      try {
        // Settings in the address win over the mailer's own options (mail.ts), and some would turn
        // encryption off, send mail somewhere else (service, proxy), run a program (sendmail) or
        // quietly drop it (jsonTransport). So only these harmless ones are allowed.
        return [...new URL(value).searchParams.keys()].every((key) => SMTP_URL_SETTINGS.has(key));
      } catch {
        return false;
      }
    },
    `may only hold these settings: ${[...SMTP_URL_SETTINGS].join(", ")} (encryption cannot be turned off)`,
  );

const authSchema = z.object({
  NODE_ENV: z.string().optional(),
  AUTH_PROVIDER: z.enum(authMethods).default("family-code-pin"),
  CODE_LOOKUP_SECRET: secretSchema,
  APP_ORIGIN: originSchema,
  SMTP_URL: optional(smtpUrl),
  MAIL_FROM: optional(z.string().min(3).max(320)),
  GOOGLE_CLIENT_ID: optional(z.string().min(1).max(512)),
  GOOGLE_CLIENT_SECRET: optional(z.string().min(1).max(512)),
  MICROSOFT_CLIENT_ID: optional(z.string().min(1).max(512)),
  MICROSOFT_CLIENT_SECRET: optional(z.string().min(1).max(512)),
  MICROSOFT_ISSUER: optional(httpsUrl),
});

/** Settings that only work as a pair. Returns the name of the missing half, if any. */
function missingHalf(
  env: Partial<Record<string, unknown>>,
  pairs: [string, string][],
): string | undefined {
  const given = new Map(Object.entries(env));
  for (const [a, b] of pairs) {
    const hasA = given.get(a) !== undefined;
    const hasB = given.get(b) !== undefined;
    if (hasA !== hasB) return hasA ? b : a;
  }
  return undefined;
}

export function loadAuthSettings(
  source: Record<string, string | undefined> = process.env,
): AuthSettings {
  const result = authSchema.safeParse(source);
  if (!result.success) {
    const given = new Map(Object.entries(source));
    const problems = result.error.issues.map((issue) => {
      const name = issue.path.join(".");
      const missing = (given.get(name) ?? "") === "";
      // Never echo a value: it may be the secret.
      return `  - ${name}: ${missing ? "missing" : issue.message}`;
    });
    throw new EnvError(
      `The API cannot start because its sign-in settings are not right:\n${problems.join("\n")}\n` +
        "Copy .env.example to .env and fill in the values.",
    );
  }
  const env = result.data;
  if (env.AUTH_PROVIDER === "dev-fake" && !isDevelopmentOrTest(env.NODE_ENV)) {
    throw new EnvError(
      "The API cannot start because AUTH_PROVIDER is dev-fake, which signs anyone in without a PIN. " +
        `It only runs when NODE_ENV is development or test (NODE_ENV is "${env.NODE_ENV ?? ""}").`,
    );
  }
  const missing = missingHalf(env, [
    ["SMTP_URL", "MAIL_FROM"],
    ["GOOGLE_CLIENT_ID", "GOOGLE_CLIENT_SECRET"],
    ["MICROSOFT_CLIENT_ID", "MICROSOFT_CLIENT_SECRET"],
  ]);
  if (missing !== undefined) {
    throw new EnvError(
      `The API cannot start because ${missing} is missing: it only works together with its pair ` +
        "(see .env.example). Set both, or neither to keep that feature off.",
    );
  }
  const oidc: AuthSettings["oidc"] = {};
  if (env.GOOGLE_CLIENT_ID !== undefined && env.GOOGLE_CLIENT_SECRET !== undefined) {
    oidc.google = {
      issuer: GOOGLE_ISSUER,
      clientId: env.GOOGLE_CLIENT_ID,
      clientSecret: env.GOOGLE_CLIENT_SECRET,
    };
  }
  if (env.MICROSOFT_CLIENT_ID !== undefined && env.MICROSOFT_CLIENT_SECRET !== undefined) {
    oidc.microsoft = {
      issuer: env.MICROSOFT_ISSUER ?? MICROSOFT_CONSUMERS_ISSUER,
      clientId: env.MICROSOFT_CLIENT_ID,
      clientSecret: env.MICROSOFT_CLIENT_SECRET,
    };
  }
  return {
    provider: env.AUTH_PROVIDER,
    codeLookupSecret: env.CODE_LOOKUP_SECRET,
    appOrigin: env.APP_ORIGIN,
    nodeEnv: env.NODE_ENV ?? "",
    mail:
      env.SMTP_URL !== undefined && env.MAIL_FROM !== undefined
        ? { smtpUrl: env.SMTP_URL, from: env.MAIL_FROM }
        : null,
    oidc,
  };
}

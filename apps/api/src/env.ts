import { z } from "zod";
import { DEFAULT_AUTH_RATE_LIMITS, type AuthRateLimits } from "./http/security.js";

const envSchema = z.object({
  /** Required. No default on purpose: the API must be told where to listen. */
  API_PORT: z.coerce.number().int().min(1).max(65535),
  API_HOST: z.string().min(1).default("127.0.0.1"),
  LOG_LEVEL: z.enum(["fatal", "error", "warn", "info", "debug", "trace", "silent"]).default("info"),
  /**
   * How many reverse proxies sit in front of the API. 0 when the API is reached directly (dev).
   * 1 behind the nginx in infra/, which overwrites X-Forwarded-For with the address it saw.
   * The rate limiter uses the address this yields, in memory only.
   */
  API_TRUST_PROXY_HOPS: z.coerce.number().int().min(0).max(5).default(0),
  /**
   * Test only: how many sign-ups one address may make per hour (production: 20, set in
   * src/http/security.ts). The browser tests sign up many families from 127.0.0.1 and need more.
   * authRateLimits() below refuses it unless NODE_ENV is test. Blank means not set.
   */
  AUTH_SIGN_UP_MAX: z.preprocess(
    (value) => (value === "" ? undefined : value),
    z.coerce.number().int().positive().optional(),
  ),
});

export type Env = z.infer<typeof envSchema>;

export class EnvError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "EnvError";
  }
}

/** Reads and checks the environment. Throws EnvError with a plain message when it is wrong. */
export function loadEnv(source: Record<string, string | undefined> = process.env): Env {
  const result = envSchema.safeParse(source);
  if (result.success) {
    return result.data;
  }
  const given = new Map(Object.entries(source));
  const problems = result.error.issues.map((issue) => {
    const name = issue.path.join(".");
    const missing = (given.get(name) ?? "") === "";
    return `  - ${name}: ${missing ? "missing" : issue.message}`;
  });
  throw new EnvError(
    `The API cannot start because its settings are not right:\n${problems.join("\n")}\n` +
      "Copy .env.example to .env and fill in the values.",
  );
}

/**
 * The sign-in and sign-up limits the API runs with. Always the defaults in src/http/security.ts,
 * except that under NODE_ENV=test AUTH_SIGN_UP_MAX replaces the number of sign-ups allowed per
 * window (the window and the sign-in limit stay the same). Set anywhere else, the API refuses to
 * start, so the setting can never quietly loosen a real server.
 */
export function authRateLimits(env: Env, nodeEnv: string | undefined): AuthRateLimits {
  if (env.AUTH_SIGN_UP_MAX === undefined) {
    return DEFAULT_AUTH_RATE_LIMITS;
  }
  if (nodeEnv !== "test") {
    throw new EnvError(
      "The API cannot start because AUTH_SIGN_UP_MAX is set. It raises the sign-up limit for the " +
        `browser tests and only runs when NODE_ENV is test (NODE_ENV is "${nodeEnv ?? ""}"). ` +
        "Remove it from this server's settings.",
    );
  }
  return {
    ...DEFAULT_AUTH_RATE_LIMITS,
    signUp: { ...DEFAULT_AUTH_RATE_LIMITS.signUp, max: env.AUTH_SIGN_UP_MAX },
  };
}

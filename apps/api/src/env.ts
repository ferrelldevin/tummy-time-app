// This file imports zod and nothing else on purpose. `pnpm db:migrate` loads it (through
// src/db/config.ts), and CI runs that before @tummy/shared is built: an import that reaches
// @tummy/shared would stop the migration with a missing-module error. Guarded by a test.
import { z } from "zod";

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
   * authRateLimits() in src/http/security.ts refuses it unless NODE_ENV is test. Blank means not set.
   */
  AUTH_SIGN_UP_MAX: z.preprocess(
    (value) => (value === "" ? undefined : value),
    z.coerce.number().int().positive().optional(),
  ),
  /**
   * Test only: how many requests one address may make per minute on every route (production:
   * 300, set in src/http/security.ts). In the browser tests two browsers share 127.0.0.1 and the
   * suite came within one request of 300 in its first minute. globalRateLimit() in
   * src/http/security.ts refuses it unless NODE_ENV is test. Blank means not set.
   */
  API_RATE_LIMIT_MAX: z.preprocess(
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

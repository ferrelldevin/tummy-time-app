import { buildApp } from "./app.js";
import { loadAuthSettings } from "./auth/config.js";
import { createAuth } from "./auth/index.js";
import { assertRowAccessOnly, openDb, PrivilegeError } from "./db/client.js";
import { loadAppDbSettings } from "./db/config.js";
import { EnvError, loadEnv } from "./env.js";
import { authRateLimits, globalRateLimit } from "./http/security.js";
import { loadStudySettings } from "./study/config.js";

try {
  const env = loadEnv();
  // The sign-in and sign-up limits: the production ones in src/http/security.ts. AUTH_SIGN_UP_MAX
  // (browser tests only) raises the sign-up limit under NODE_ENV=test and stops the API here
  // anywhere else, before anything connects.
  const rateLimits = authRateLimits(env, process.env.NODE_ENV);
  // The general limit, 300 requests a minute per address. API_RATE_LIMIT_MAX (browser tests only)
  // raises it under NODE_ENV=test and stops the API here anywhere else.
  const rateLimit = globalRateLimit(env, process.env.NODE_ENV);
  // Sign-in settings are checked before anything connects: a missing secret, a wrong origin or
  // dev-fake outside development and test stops the API here.
  const authSettings = loadAuthSettings();
  const study = loadStudySettings();
  if (study.warning) console.warn(study.warning);
  const db = openDb(loadAppDbSettings());
  try {
    // Fails fast if the database is down, or if this is not the low-privilege app user.
    await assertRowAccessOnly(db.pool);
  } catch (error) {
    await db.close();
    throw error;
  }
  // Sign-in problems (a provider that cannot be reached, a reset email that did not go) are
  // logged through the app's logger once it exists. The messages hold no secrets or emails.
  let warn: (message: string) => void = (message) => {
    console.warn(message);
  };
  const auth = await createAuth({
    db: db.db,
    settings: authSettings,
    rateLimits,
    log: (message) => {
      warn(message);
    },
  });
  const app = buildApp({
    ...env,
    db,
    appOrigin: authSettings.appOrigin,
    rateLimit,
    auth,
    study: { enabled: study.enabled },
  });
  warn = (message) => {
    app.log.warn(message);
  };
  for (const signal of ["SIGINT", "SIGTERM"] as const) {
    process.once(signal, () => {
      void app.close().then(() => process.exit(0));
    });
  }
  await app.listen({ port: env.API_PORT, host: env.API_HOST });
} catch (error) {
  if (error instanceof EnvError || error instanceof PrivilegeError) {
    console.error(error.message);
  } else {
    const code =
      typeof error === "object" && error !== null && "code" in error ? String(error.code) : "";
    // The full error is not printed: a database error can quote connection details or values.
    console.error(
      `The API failed to start${code ? ` (${code})` : ""}. Is the database running? See docs/runbook.md.`,
    );
  }
  process.exit(1);
}

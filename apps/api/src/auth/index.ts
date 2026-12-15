import type { Db } from "../db/client.js";
import { DEFAULT_AUTH_RATE_LIMITS, type AuthRateLimits } from "../http/security.js";
import { systemClock, type Clock } from "./clock.js";
import type { AuthSettings } from "./config.js";
import { devFakeProvider } from "./dev-fake.js";
import { familyCodePinProvider } from "./family-code-pin.js";
import { deriveKeys } from "./keys.js";
import { noMailer, smtpMailer, type Mailer } from "./mail.js";
import { oidcService } from "./oidc.js";
import { passwordChecker } from "./password-check.js";
import { pinChecker } from "./pin-check.js";
import { createPinHasher, type PinHasher } from "./pin-hash.js";
import type { AuthProvider } from "./provider.js";
import type { AuthDeps } from "./routes.js";
import { sessionService } from "./sessions.js";

export interface CreateAuthOptions {
  db: Db;
  settings: AuthSettings;
  clock?: Clock;
  rateLimits?: AuthRateLimits;
  /** Tests pass a wrapped hasher to see how many Argon2id checks ran. */
  hasher?: PinHasher;
  /** Tests pass a mailer that keeps its messages. Otherwise SMTP_URL decides. */
  mailer?: Mailer;
  /** Where sign-in problems are logged (never a secret, a code, a token or an email). */
  log?: (message: string) => void;
}

/** Builds everything sign-in needs. Async because the dummy hash is made at start-up. */
export async function createAuth(options: CreateAuthOptions): Promise<AuthDeps> {
  const clock = options.clock ?? systemClock;
  const hasher = options.hasher ?? (await createPinHasher());
  const { db, settings } = options;
  const keys = deriveKeys(settings.codeLookupSecret);
  const checkPin = pinChecker(db, hasher, clock);
  const pinDeps = { db, secret: settings.codeLookupSecret, keys, hasher, checkPin };
  const provider: AuthProvider =
    settings.provider === "dev-fake"
      ? devFakeProvider(pinDeps, settings.nodeEnv)
      : familyCodePinProvider(pinDeps);
  const mailer =
    options.mailer ??
    (settings.mail ? smtpMailer(settings.mail.smtpUrl, settings.mail.from) : noMailer);
  return {
    db,
    provider,
    sessions: sessionService(db, clock),
    checkPin,
    rateLimits: options.rateLimits ?? DEFAULT_AUTH_RATE_LIMITS,
    clock,
    hasher,
    checkPassword: passwordChecker(db, hasher, clock),
    secret: settings.codeLookupSecret,
    keys,
    mailer,
    oidc: oidcService({
      settings: settings.oidc,
      appOrigin: settings.appOrigin,
      keys,
      clock,
      ...(options.log ? { log: options.log } : {}),
    }),
    appOrigin: settings.appOrigin,
    settings: { nodeEnv: settings.nodeEnv },
    ...(options.log ? { log: options.log } : {}),
  };
}

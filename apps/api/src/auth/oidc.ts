import { createHmac, timingSafeEqual } from "node:crypto";
import type { CookieSerializeOptions } from "@fastify/cookie";
import * as client from "openid-client";
import type { SignInProvider } from "@tummy/shared";
import type { Clock } from "./clock.js";
import type { OidcProviderSettings } from "./config.js";
import type { DerivedKeys } from "./keys.js";

/**
 * "Sign in with Google / Microsoft" (ADR 0014), with the openid-client library (MIT). Nothing
 * here checks a token itself: openid-client does the OpenID Connect checks (the ID token's
 * signature, issuer, audience, expiry and nonce, the state, and PKCE).
 *
 * The round trip:
 * 1. start: a fresh state, nonce and PKCE verifier go into a short-lived signed cookie, and the
 *    browser is sent to the provider asking only for "openid" (no name, no email, no photo).
 * 2. callback: the cookie is read and cleared, openid-client swaps the code for the ID token and
 *    checks it, and the route gets back only the issuer and the provider's number for the person.
 *    Those are stored only as a keyed hash (src/auth/keys.ts).
 *
 * A provider is on only when its client ID and secret are set (src/auth/config.ts). The
 * provider's settings are fetched on first use, not at start-up, so the API starts even when a
 * provider cannot be reached.
 */

export const OIDC_COOKIE = "__Host-tummy_oidc";
/** The round trip must finish within 10 minutes. */
export const OIDC_COOKIE_MAX_AGE_MS = 10 * 60 * 1000;

export const OIDC_COOKIE_ATTRIBUTES = {
  path: "/",
  httpOnly: true,
  secure: true,
  // Lax, so the browser sends it on the provider's redirect back (a top-level GET).
  sameSite: "lax",
} as const satisfies CookieSerializeOptions;

/** "again": the signed-in owner proving it is them by signing in again (ADR 0018). */
export type OidcMode = "sign-in" | "link" | "again";

interface CookiePayload {
  /** Format version. */
  v: 1;
  p: SignInProvider;
  m: OidcMode;
  s: string;
  n: string;
  c: string;
  /** When the round trip started, in ms. */
  t: number;
  /**
   * For linking and signing in again: the owner session that started it (its ID hash, already a
   * one-way hash of the token). The callback acts only for that same session (ADR 0018).
   */
  b?: string;
}

export type OidcFinish =
  | { ok: true; mode: OidcMode; issuer: string; subject: string; boundTo: string | null }
  | { ok: false; mode: OidcMode | null };

export interface OidcService {
  /** The providers switched on, in a fixed order. */
  readonly providers: SignInProvider[];
  /**
   * Starts a round trip. Linking and signing in again must name the owner session that started
   * it (`boundTo`, its ID hash); the callback checks the same session comes back.
   */
  start(
    provider: SignInProvider,
    mode: OidcMode,
    boundTo?: string,
  ): Promise<{ url: string; cookie: string }>;
  finish(
    provider: SignInProvider,
    cookie: string | undefined,
    query: Record<string, string | undefined>,
  ): Promise<OidcFinish>;
}

export function redirectUri(appOrigin: string, provider: SignInProvider): string {
  return `${appOrigin}/api/auth/providers/${provider}/callback`;
}

export function oidcService(options: {
  settings: Partial<Record<SignInProvider, OidcProviderSettings>>;
  appOrigin: string;
  keys: DerivedKeys;
  clock: Clock;
  /** Where to log a failed round trip (never its tokens or codes). */
  log?: (reason: string) => void;
}): OidcService {
  const { settings, appOrigin, keys, clock } = options;
  // A Map, so a provider name from a request is never used as an object key.
  const settingsFor = new Map(
    (Object.entries(settings) as [SignInProvider, OidcProviderSettings | undefined][]).filter(
      (entry): entry is [SignInProvider, OidcProviderSettings] => entry[1] !== undefined,
    ),
  );
  const providers = (["google", "microsoft"] as const).filter((p) => settingsFor.has(p));
  const configs = new Map<SignInProvider, Promise<client.Configuration>>();

  function configFor(provider: SignInProvider): Promise<client.Configuration> {
    const known = configs.get(provider);
    if (known) return known;
    const s = settingsFor.get(provider);
    if (!s) return Promise.reject(new Error(`${provider} is not configured`));
    const made = client
      .discovery(new URL(s.issuer), s.clientId, s.clientSecret, undefined, {
        // Plain http is allowed only when a test sets allowInsecureRequests for its local stand-in
        // issuer on 127.0.0.1; loadAuthSettings never sets it, so a real provider is always https.
        // eslint-disable-next-line @typescript-eslint/no-deprecated -- marked deprecated by openid-client only so it stands out; used for tests alone, as above.
        ...(s.allowInsecureRequests ? { execute: [client.allowInsecureRequests] } : {}),
      })
      .catch((error: unknown) => {
        // Try again next time rather than keep a failure.
        configs.delete(provider);
        throw error;
      });
    configs.set(provider, made);
    return made;
  }

  function sign(body: string): string {
    return createHmac("sha256", keys.oidcCookie).update(body, "utf8").digest("base64url");
  }

  function sealCookie(payload: CookiePayload): string {
    const body = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
    return `${body}.${sign(body)}`;
  }

  function openCookie(value: string | undefined): CookiePayload | null {
    if (value === undefined || value.length > 2048) return null;
    const [body, mac, ...rest] = value.split(".");
    if (!body || !mac || rest.length > 0) return null;
    const expected = Buffer.from(sign(body), "utf8");
    const given = Buffer.from(mac, "utf8");
    if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null;
    try {
      const parsed = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as unknown;
      // Signed by this server, so its shape is ours; the version check keeps old cookies out.
      return (parsed as { v?: unknown }).v === 1 ? (parsed as CookiePayload) : null;
    } catch {
      return null;
    }
  }

  return {
    providers,

    async start(provider, mode, boundTo) {
      if (mode !== "sign-in" && !boundTo) throw new Error(`${mode} must be bound to a session`);
      const config = await configFor(provider);
      const verifier = client.randomPKCECodeVerifier();
      const payload: CookiePayload = {
        v: 1,
        p: provider,
        m: mode,
        s: client.randomState(),
        n: client.randomNonce(),
        c: verifier,
        t: clock.now().getTime(),
        ...(mode !== "sign-in" && boundTo ? { b: boundTo } : {}),
      };
      const url = client.buildAuthorizationUrl(config, {
        redirect_uri: redirectUri(appOrigin, provider),
        scope: "openid",
        response_type: "code",
        code_challenge: await client.calculatePKCECodeChallenge(verifier),
        code_challenge_method: "S256",
        state: payload.s,
        nonce: payload.n,
        // Always ask which account, so a shared computer does not pick the last person's.
        prompt: "select_account",
      });
      return { url: url.href, cookie: sealCookie(payload) };
    },

    async finish(provider, cookie, query) {
      const payload = openCookie(cookie);
      if (payload?.p !== provider) {
        options.log?.("no valid round-trip cookie");
        return { ok: false, mode: null };
      }
      const age = clock.now().getTime() - payload.t;
      if (age < 0 || age > OIDC_COOKIE_MAX_AGE_MS) {
        options.log?.("round trip took too long");
        return { ok: false, mode: payload.m };
      }
      try {
        const config = await configFor(provider);
        const current = new URL(redirectUri(appOrigin, provider));
        for (const [key, value] of Object.entries(query)) {
          if (value !== undefined) current.searchParams.set(key, value);
        }
        const tokens = await client.authorizationCodeGrant(config, current, {
          pkceCodeVerifier: payload.c,
          expectedState: payload.s,
          expectedNonce: payload.n,
          idTokenExpected: true,
        });
        const claims = tokens.claims();
        if (!claims || typeof claims.sub !== "string" || claims.sub === "") {
          options.log?.("no subject in the ID token");
          return { ok: false, mode: payload.m };
        }
        return {
          ok: true,
          mode: payload.m,
          issuer: claims.iss,
          subject: claims.sub,
          boundTo: typeof payload.b === "string" ? payload.b : null,
        };
      } catch (error) {
        // The library's own error name and code only: never the response, which holds tokens.
        const e = error as { name?: unknown; code?: unknown };
        options.log?.(`provider round trip failed: ${String(e.name)} ${String(e.code)}`);
        return { ok: false, mode: payload.m };
      }
    },
  };
}

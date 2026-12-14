import { useEffect, useState } from "react";
import type { MouseEvent } from "react";
import { useLocation, useNavigate } from "react-router";
import { authOptionsResponseSchema, providerResults } from "@tummy/shared";
import type { AuthOptions, ProviderResult, SignInProvider } from "@tummy/shared";
import { apiCall } from "../../api";
import { Alert } from "../../components/Alert";
import { wipeLocalData } from "../../log/local-data";
import { en } from "../../strings/en";

/**
 * Pieces the owner sign-in screens share (ADR 0014): which ways in the server offers, the "sign
 * in with" buttons, and the message after a provider round trip.
 */

/** What a server with nothing configured offers. Used while the answer is missing. */
const NOTHING_EXTRA: AuthOptions = { emailPassword: true, providers: [], passwordReset: false };

/**
 * GET /api/auth/options. Null while asking. If the server cannot be reached, it answers as a
 * server with nothing extra configured: no provider buttons and no reset mail, so no screen
 * offers a way in that may not exist. Kept in memory for this screen only.
 */
export function useAuthOptions(): AuthOptions | null {
  const [options, setOptions] = useState<AuthOptions | null>(null);
  useEffect(() => {
    const controller = new AbortController();
    void apiCall("/api/auth/options", authOptionsResponseSchema, {
      signal: controller.signal,
    }).then((result) => {
      if (controller.signal.aborted) return;
      setOptions(result.ok ? result.data : NOTHING_EXTRA);
    });
    return () => {
      controller.abort();
    };
  }, []);
  return options;
}

/** A provider's name as people know it, from the string catalog. */
export function providerName(provider: SignInProvider): string {
  return en.account.providers[provider];
}

/**
 * The start of a "sign in with" round trip. A full page load, never fetch (the API redirects).
 * Adding a provider to the owner's sign-in starts differently (LinkProviders, ADR 0018).
 */
export function providerStartUrl(provider: SignInProvider, again = false): string {
  return `/api/auth/providers/${provider}/start?mode=${again ? "again" : "sign-in"}`;
}

/**
 * One button-looking link per configured provider. For a sign-in, this phone's copy of the log
 * is deleted first, as before every sign-in (SignIn.tsx), so nothing from an account that was
 * signed in here before can be sent to the new one.
 */
export function ProviderButtons({
  providers,
  label,
  sameFamily = false,
}: {
  providers: readonly SignInProvider[];
  /** A template with {provider}, such as "Sign in with {provider}". */
  label: string;
  /**
   * The owner signing in again to the family already on this phone (to delete it, or to confirm
   * a change, ADR 0018): the copy of the log is kept, so tummy times not sent yet are not lost.
   * The API lets only the same owner login come back from this round trip.
   */
  sameFamily?: boolean;
}) {
  if (providers.length === 0) return null;
  function go(event: MouseEvent<HTMLAnchorElement>, href: string) {
    if (sameFamily) return;
    event.preventDefault();
    void wipeLocalData()
      .catch(() => undefined)
      .then(() => {
        window.location.assign(href);
      });
  }
  return (
    <div className="stack">
      {providers.map((provider) => {
        const href = providerStartUrl(provider, sameFamily);
        return (
          <a
            key={provider}
            href={href}
            className="btn btn--secondary btn--block btn--large"
            onClick={(event) => {
              go(event, href);
            }}
          >
            {label.replace("{provider}", providerName(provider))}
          </a>
        );
      })}
    </div>
  );
}

function isProviderResult(value: string | null): value is ProviderResult {
  return value !== null && (providerResults as readonly string[]).includes(value);
}

/**
 * Reads `?signin=<result>` once, keeps it in memory, and takes it out of the address (replace,
 * so Back does not show the message again).
 */
export function useSignInResult(): ProviderResult | null {
  const location = useLocation();
  const navigate = useNavigate();
  const [result] = useState<ProviderResult | null>(() => {
    const value = new URLSearchParams(location.search).get("signin");
    return isProviderResult(value) ? value : null;
  });
  const hasQuery = location.search.includes("signin=");
  useEffect(() => {
    if (hasQuery) void navigate(location.pathname, { replace: true });
  }, [hasQuery, location.pathname, navigate]);
  return result;
}

const resultText: Record<ProviderResult, string> = {
  "signed-in": en.account.signInResult.signedIn,
  "new-family": en.account.signInResult.newFamily,
  linked: en.account.signInResult.linked,
  failed: en.account.signInResult.failed,
  "already-linked": en.account.signInResult.alreadyLinked,
  "not-allowed": en.account.signInResult.notAllowed,
  "signed-in-again": en.account.signInResult.signedInAgain,
  "other-account": en.account.signInResult.otherAccount,
};

export function isGoodResult(result: ProviderResult): boolean {
  return (
    result === "signed-in" ||
    result === "new-family" ||
    result === "linked" ||
    result === "signed-in-again"
  );
}

/** The polite message for a provider round trip. Problems are announced at once. */
export function SignInResultNotice({ result }: { result: ProviderResult | null }) {
  if (result === null) return null;
  return <Alert kind={isGoodResult(result) ? "success" : "error"}>{resultText[result]}</Alert>;
}

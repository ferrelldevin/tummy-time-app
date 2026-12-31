import { vi } from "vitest";
import type { AuthOptions, MeResponse } from "@tummy/shared";

export interface StubCall {
  url: string;
  method: string;
  headers: Record<string, string>;
  body: unknown;
  credentials: RequestCredentials | undefined;
  referrerPolicy: ReferrerPolicy | undefined;
}

type Reply = { status: number; body: unknown } | "network-error";

/** The /api/me fields an owner sees: an email login, no providers linked. */
export const ownerMe: Partial<MeResponse> = {
  role: "owner",
  codePhones: 0,
  pinSet: false,
  ownerSignIn: { email: true, providers: [] },
};

/** The /api/me fields a helper sees: signed in with the code of a family that has an owner. */
export const helperMe: Partial<MeResponse> = {
  role: "helper",
  pinSet: true,
  ownerSignIn: null,
};

/**
 * The caregiver /api/me reports by default: a made-up person who already said who they are and
 * finished the basics, so tests of other screens are not held at "Who is using this phone?"
 * (ADR 0015). Pass `me: { caregiver: null }` to test that screen.
 */
export const sampleCaregiver = {
  id: "0d3e5a10-0000-4000-8000-c0000000000a",
  name: "Sam",
  relationship: "other-family",
  isOwner: false,
  basicsDone: true,
} as const;

/** URLs whose success signs this phone in, as the real API does. */
const signInUrls = new Set([
  "/api/auth/sign-in/finish",
  "/api/auth/sign-up/finish",
  "/api/auth/owner/sign-in",
  "/api/auth/owner/sign-up",
]);

/**
 * A stand-in for the API in unit tests. Health is always fine. /api/me answers signed in or
 * signed out as set (by default as a family with no owner; `me` changes any field), and so does
 * a log pull (an empty log). /api/auth/options answers `authOptions` (no providers, no reset
 * mail, as on a server with nothing configured). Other answers come from `replies`, by
 * "METHOD path".
 */
export function stubApi(
  options: {
    signedIn?: boolean;
    phones?: number;
    me?: Partial<Omit<MeResponse, "signedIn">>;
    authOptions?: Partial<AuthOptions>;
    replies?: Record<string, Reply[]>;
  } = {},
) {
  const calls: StubCall[] = [];
  const replies = new Map(Object.entries(options.replies ?? {}));
  let signedIn = options.signedIn ?? false;
  const fetchStub = vi.fn((input: RequestInfo | URL, init: RequestInit = {}) => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    const method = init.method ?? "GET";
    const headers = new Map(Object.entries((init.headers ?? {}) as Record<string, string>));
    calls.push({
      url,
      method,
      headers: Object.fromEntries(headers),
      body: typeof init.body === "string" ? (JSON.parse(init.body) as unknown) : undefined,
      credentials: init.credentials,
      referrerPolicy: init.referrerPolicy,
    });
    const queued = replies.get(`${method} ${url}`);
    const next = queued?.shift();
    if (next === "network-error") return Promise.reject(new TypeError("Failed to fetch"));
    if (next) {
      if (signInUrls.has(url)) {
        signedIn = next.status < 300;
      }
      return Promise.resolve(Response.json(next.body, { status: next.status }));
    }
    if (url === "/api/health") return Promise.resolve(Response.json({ ok: true }));
    if (url === "/api/me" && method === "GET") {
      return Promise.resolve(
        signedIn
          ? Response.json({
              signedIn: true,
              phonesSignedIn: options.phones ?? 1,
              role: "family",
              codePhones: options.phones ?? 1,
              pinSet: true,
              ownerSignIn: null,
              ...options.me,
              caregiver:
                options.me && "caregiver" in options.me
                  ? options.me.caregiver
                  : { ...sampleCaregiver, isOwner: options.me?.role === "owner" },
            })
          : Response.json(
              { error: { code: "unauthorized", message: "Please sign in." } },
              { status: 401 },
            ),
      );
    }
    if (url === "/api/auth/options" && method === "GET") {
      return Promise.resolve(
        Response.json({
          emailPassword: true,
          providers: [],
          passwordReset: false,
          ...options.authOptions,
        }),
      );
    }
    if (url.startsWith("/api/logs?") && method === "GET") {
      return Promise.resolve(
        signedIn
          ? Response.json({ entries: [], latestRev: 0, more: false })
          : Response.json(
              { error: { code: "unauthorized", message: "Please sign in." } },
              { status: 401 },
            ),
      );
    }
    // A server with baby profiles and a family with none yet (ADR 0026). A server from before
    // them answers 404: queue that reply for the test that needs it.
    if (url === "/api/babies" && method === "GET") {
      return Promise.resolve(
        signedIn
          ? Response.json({ babies: [] })
          : Response.json(
              { error: { code: "unauthorized", message: "Please sign in." } },
              { status: 401 },
            ),
      );
    }
    return Promise.resolve(
      Response.json({ error: { code: "not_found", message: "x" } }, { status: 404 }),
    );
  });
  vi.stubGlobal("fetch", fetchStub);
  return { calls, setSignedIn: (v: boolean) => (signedIn = v) };
}

export function apiError(code: string, status: number): Reply {
  return { status, body: { error: { code, message: "fixed message" } } };
}

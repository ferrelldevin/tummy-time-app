import { act, cleanup, render, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { wipeLocalData } from "./log/local-data";
import { REQUEST_TIMEOUT_MS } from "./log/retry";
import { SessionProvider, useSession } from "./session";

/**
 * GET /api/me answers that arrive late or never (web correctness audit, M1 and M2), and a delete
 * of the phone's copy that fails (L1). The provider is drawn on its own, with a probe that reads
 * the session, so each test controls exactly when each answer arrives.
 */

let session: ReturnType<typeof useSession> | null = null;
function Probe() {
  session = useSession();
  return <p>{session.status}</p>;
}
function current(): ReturnType<typeof useSession> {
  if (session === null) throw new Error("The probe has not drawn yet.");
  return session;
}

const me = {
  signedIn: true,
  phonesSignedIn: 1,
  role: "family",
  codePhones: 1,
  pinSet: true,
  ownerSignIn: null,
  caregiver: null,
};
function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}
const unauthorized = () => json(401, { error: { code: "unauthorized", message: "Sign in." } });
const emptyLog = () => json(200, { entries: [], latestRev: 0, more: false });

/** A fetch that never answers, but gives up the way the browser does when its signal aborts. */
function stalled(init: RequestInit | undefined): Promise<Response> {
  return new Promise<Response>((_resolve, reject) => {
    init?.signal?.addEventListener("abort", () => {
      reject(new DOMException("The operation was aborted.", "AbortError"));
    });
  });
}

afterEach(async () => {
  cleanup();
  session = null;
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  await wipeLocalData();
});

describe("answers from /api/me", () => {
  it("an older answer that arrives late never replaces a newer one (M1)", async () => {
    let releaseFirst: (r: Response) => void = () => undefined;
    let asked = 0;
    vi.stubGlobal(
      "fetch",
      vi.fn((url: string) => {
        if (url.startsWith("/api/me")) {
          asked += 1;
          // The first ask (on open, before sign-in) is stuck on a slow line.
          if (asked === 1) {
            return new Promise<Response>((resolve) => {
              releaseFirst = resolve;
            });
          }
          return Promise.resolve(json(200, me));
        }
        return Promise.resolve(emptyLog());
      }),
    );
    render(
      <SessionProvider>
        <Probe />
      </SessionProvider>,
    );
    expect(current().status).toBe("checking");
    // Signed in meanwhile: the screen asks again, and the server says yes.
    await act(async () => {
      await current().refresh();
    });
    expect(current().status).toBe("signedIn");
    // Now the first, older answer arrives: "not signed in". It is out of date, so it is ignored.
    await act(async () => {
      releaseFirst(unauthorized());
      await new Promise((r) => setTimeout(r, 30));
    });
    expect(current().status).toBe("signedIn");
    expect(current().confirmed).toBe(true);
  });

  it("an answer still on its way when the person signs out does not sign the phone back in", async () => {
    let releaseLate: (r: Response) => void = () => undefined;
    let asked = 0;
    vi.stubGlobal(
      "fetch",
      vi.fn((url: string) => {
        if (url.startsWith("/api/me")) {
          asked += 1;
          if (asked === 1) return Promise.resolve(json(200, me));
          // A Try again sent before the sign-out, answered after it.
          return new Promise<Response>((resolve) => {
            releaseLate = resolve;
          });
        }
        return Promise.resolve(emptyLog());
      }),
    );
    render(
      <SessionProvider>
        <Probe />
      </SessionProvider>,
    );
    await waitFor(() => {
      expect(current().status).toBe("signedIn");
    });
    let late: Promise<void> = Promise.resolve();
    act(() => {
      late = current().refresh();
    });
    act(() => {
      current().markSignedOut("thisPhone");
    });
    expect(current().status).toBe("signedOut");
    await act(async () => {
      releaseLate(json(200, me));
      await late;
    });
    expect(current().status).toBe("signedOut");
    expect(current().signedOutReason).toBe("thisPhone");
  });

  it("a 401 that replaces the check of a sync 401 still says the session ended", async () => {
    let releaseCheck: (r: Response) => void = () => undefined;
    let asked = 0;
    vi.stubGlobal(
      "fetch",
      vi.fn((url: string) => {
        if (url.startsWith("/api/me")) {
          asked += 1;
          if (asked === 1) return Promise.resolve(json(200, me));
          // The check of the sync 401 is slow to answer.
          if (asked === 2) {
            return new Promise<Response>((resolve) => {
              releaseCheck = resolve;
            });
          }
          return Promise.resolve(unauthorized());
        }
        // Every sync request is refused: the session ended on the server.
        return Promise.resolve(unauthorized());
      }),
    );
    render(
      <SessionProvider>
        <Probe />
      </SessionProvider>,
    );
    // Signed in, then sync gets a 401 and the check of it is sent.
    await waitFor(() => {
      expect(asked).toBe(2);
    });
    // A newer ask (Try again) gets the 401 first.
    await act(async () => {
      await current().refresh();
    });
    expect(current().status).toBe("signedOut");
    expect(current().signedOutReason).toBe("ended");
    await act(async () => {
      releaseCheck(unauthorized());
      await new Promise((r) => setTimeout(r, 30));
    });
    expect(current().signedOutReason).toBe("ended");
  });

  it("the same when the replaced check answers first", async () => {
    let releaseCheck: (r: Response) => void = () => undefined;
    let releaseRefresh: (r: Response) => void = () => undefined;
    let asked = 0;
    vi.stubGlobal(
      "fetch",
      vi.fn((url: string) => {
        if (url.startsWith("/api/me")) {
          asked += 1;
          if (asked === 1) return Promise.resolve(json(200, me));
          return new Promise<Response>((resolve) => {
            if (asked === 2) releaseCheck = resolve;
            else releaseRefresh = resolve;
          });
        }
        return Promise.resolve(unauthorized());
      }),
    );
    render(
      <SessionProvider>
        <Probe />
      </SessionProvider>,
    );
    await waitFor(() => {
      expect(asked).toBe(2);
    });
    let later: Promise<void> = Promise.resolve();
    act(() => {
      later = current().refresh();
    });
    // The check, sent first, answers first: it was replaced, so it is ignored and clears itself.
    await act(async () => {
      releaseCheck(unauthorized());
      await new Promise((r) => setTimeout(r, 30));
    });
    await act(async () => {
      releaseRefresh(unauthorized());
      await later;
    });
    expect(current().status).toBe("signedOut");
    expect(current().signedOutReason).toBe("ended");
  });

  it("after a sign-out, a 401 is not read as the end of a check that was still out", async () => {
    let asked = 0;
    vi.stubGlobal(
      "fetch",
      vi.fn((url: string) => {
        if (url.startsWith("/api/me")) {
          asked += 1;
          if (asked === 1) return Promise.resolve(json(200, me));
          if (asked === 2) return new Promise<Response>(() => undefined);
          return Promise.resolve(unauthorized());
        }
        return Promise.resolve(unauthorized());
      }),
    );
    render(
      <SessionProvider>
        <Probe />
      </SessionProvider>,
    );
    await waitFor(() => {
      expect(asked).toBe(2);
    });
    act(() => {
      current().markSignedOut("thisPhone");
    });
    await act(async () => {
      await current().refresh();
    });
    expect(current().status).toBe("signedOut");
    expect(current().signedOutReason).toBe("thisPhone");
  });

  it("the first ask gives up after REQUEST_TIMEOUT_MS, so the no-signal path runs (M2)", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    vi.stubGlobal(
      "fetch",
      vi.fn((_url: string, init?: RequestInit) => stalled(init)),
    );
    render(
      <SessionProvider>
        <Probe />
      </SessionProvider>,
    );
    expect(current().status).toBe("checking");
    await act(async () => {
      await vi.advanceTimersByTimeAsync(REQUEST_TIMEOUT_MS + 1);
    });
    vi.useRealTimers();
    // No copy of the log on this phone, so the no-signal answer is "signed out" (Block 7).
    await waitFor(() => {
      expect(current().status).toBe("signedOut");
    });
  });
});

describe("a delete of the phone's copy that fails (L1)", () => {
  it("a 401 on open does not leave an unhandled rejection behind", async () => {
    const unhandled: unknown[] = [];
    const onUnhandled = (reason: unknown) => {
      unhandled.push(reason);
    };
    process.on("unhandledRejection", onUnhandled);
    try {
      // The browser refuses to delete the database (some private modes, a storage fault).
      vi.spyOn(indexedDB, "deleteDatabase").mockImplementation(() => {
        const request = {} as IDBOpenDBRequest;
        setTimeout(() => {
          request.onerror?.call(request, new Event("error"));
        }, 0);
        return request;
      });
      vi.stubGlobal(
        "fetch",
        vi.fn(() => Promise.resolve(unauthorized())),
      );
      render(
        <SessionProvider>
          <Probe />
        </SessionProvider>,
      );
      await waitFor(() => {
        expect(current().status).toBe("signedOut");
      });
      await new Promise((r) => setTimeout(r, 30));
      expect(unhandled).toEqual([]);
    } finally {
      process.off("unhandledRejection", onUnhandled);
    }
  });
});

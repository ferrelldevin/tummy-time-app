import { act, cleanup, render, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { startLogSync, wipeLocalData } from "./log/local-data";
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

  /**
   * A server whose /api/me answers are given one by one: "yes", "no", "error" (a 500), "offline"
   * (no answer at all) or "hold" (answered later, through `held`). The first `refusedSyncs` sync
   * requests get a 401: all of them, unless a test says fewer. `asked()` counts the /api/me asks,
   * `syncs()` the sync requests.
   */
  function serverAnswers(
    answers: ("yes" | "no" | "error" | "offline" | "hold")[],
    refusedSyncs = Infinity,
  ) {
    let asked = 0;
    let syncs = 0;
    const held = new Map<number, (r: Response) => void>();
    vi.stubGlobal(
      "fetch",
      vi.fn((url: string) => {
        if (!url.startsWith("/api/me")) {
          syncs += 1;
          return Promise.resolve(syncs <= refusedSyncs ? unauthorized() : emptyLog());
        }
        asked += 1;
        const mine = asked;
        const answer = answers[mine - 1] ?? "no";
        if (answer === "yes") return Promise.resolve(json(200, me));
        if (answer === "no") return Promise.resolve(unauthorized());
        if (answer === "error") return Promise.resolve(json(500, {}));
        if (answer === "offline") return Promise.reject(new TypeError("Failed to fetch"));
        return new Promise<Response>((resolve) => {
          held.set(mine, resolve);
        });
      }),
    );
    return { asked: () => asked, syncs: () => syncs, held };
  }

  it("an old check that ends late does not clear the check that took its place", async () => {
    const server = serverAnswers(["yes", "hold", "yes", "hold", "no"]);
    render(
      <SessionProvider>
        <Probe />
      </SessionProvider>,
    );
    // Signed in, then a sync 401: its check (ask 2) is slow.
    await waitFor(() => {
      expect(server.asked()).toBe(2);
    });
    // The person signs out and in again (ask 3) while that check is still out.
    act(() => {
      current().markSignedOut("thisPhone");
    });
    await wipeLocalData();
    await act(async () => {
      await current().refresh();
    });
    expect(current().status).toBe("signedIn");
    // The new session gets a sync 401 too: a second check (ask 4) takes the place.
    await waitFor(() => {
      expect(server.asked()).toBe(4);
    });
    // Now the old check ends. The second one is still out, and must still count as out:
    await act(async () => {
      server.held.get(2)?.(unauthorized());
      await new Promise((r) => setTimeout(r, 30));
    });
    expect(current().status).toBe("signedIn");
    // so another sync 401 (a screen started sync again) does not send a third check,
    const before = server.syncs();
    await act(async () => {
      await startLogSync();
      await waitFor(() => {
        expect(server.syncs()).toBeGreaterThan(before);
      });
      await new Promise((r) => setTimeout(r, 30));
    });
    expect(server.asked()).toBe(4);
    // and a refresh() that replaces it, and is told no, says that the session ended.
    await act(async () => {
      await current().refresh();
    });
    expect(server.asked()).toBe(5);
    expect(current().status).toBe("signedOut");
    expect(current().signedOutReason).toBe("ended");
  });

  it("a sync 401 after a newer yes gets its own check, though an old check is still out", async () => {
    const server = serverAnswers(["yes", "hold", "yes", "no"]);
    render(
      <SessionProvider>
        <Probe />
      </SessionProvider>,
    );
    await waitFor(() => {
      expect(server.asked()).toBe(2);
    });
    // A newer ask (ask 3) is told yes, so sync starts again, and gets another 401. The old check's
    // answer will not be used any more, so waiting for it would leave this 401 with no check at all.
    await act(async () => {
      await current().refresh();
    });
    await waitFor(() => {
      expect(server.asked()).toBe(4);
    });
    await waitFor(() => {
      expect(current().status).toBe("signedOut");
    });
    expect(current().signedOutReason).toBe("ended");
  });

  it("a check replaced by an ask that gets an error is asked again on the timer", async () => {
    const server = serverAnswers(["yes", "hold", "error", "no"]);
    render(
      <SessionProvider>
        <Probe />
      </SessionProvider>,
    );
    await waitFor(() => {
      expect(server.asked()).toBe(2);
    });
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    // A newer ask replaces the check, and cannot tell. Then the check says no: out of date.
    await act(async () => {
      await current().refresh();
      server.held.get(2)?.(unauthorized());
    });
    expect(current().status).toBe("error");
    // The sync 401 is still not settled, so it is asked again by itself (the first wait is at
    // most 8 s). The session did end: signed out, and the copy of the log is deleted.
    await act(async () => {
      await vi.advanceTimersByTimeAsync(8001);
    });
    expect(server.asked()).toBe(4);
    expect(current().status).toBe("signedOut");
    expect(current().signedOutReason).toBe("ended");
  });

  it("the timer does not cut short an ask the person made", async () => {
    const server = serverAnswers(["yes", "hold", "error", "hold", "no"]);
    render(
      <SessionProvider>
        <Probe />
      </SessionProvider>,
    );
    await waitFor(() => {
      expect(server.asked()).toBe(2);
    });
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    // The error screen, with the timer set. Then the person taps Try again on a slow line.
    await act(async () => {
      await current().refresh();
    });
    let tapped: Promise<void> = Promise.resolve();
    act(() => {
      tapped = current().refresh();
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(8001);
    });
    // Still the person's ask, and its answer is used.
    expect(server.asked()).toBe(4);
    await act(async () => {
      server.held.get(4)?.(unauthorized());
      await tapped;
    });
    expect(current().status).toBe("signedOut");
    expect(current().signedOutReason).toBe("ended");
  });

  it("failed tries by the person do not push the timer's next ask further away", async () => {
    const server = serverAnswers(["yes", "hold", "error", "error", "error", "no"]);
    render(
      <SessionProvider>
        <Probe />
      </SessionProvider>,
    );
    await waitFor(() => {
      expect(server.asked()).toBe(2);
    });
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    await act(async () => {
      for (let i = 0; i < 3; i += 1) await current().refresh();
    });
    expect(server.asked()).toBe(5);
    // Still the first wait, at most 8 s.
    await act(async () => {
      await vi.advanceTimersByTimeAsync(8001);
    });
    expect(server.asked()).toBe(6);
    expect(current().signedOutReason).toBe("ended");
  });

  it("a yes settles a sync 401: a later 401 with nothing in between is not read as ended", async () => {
    const server = serverAnswers(["yes", "yes", "no"], 1);
    render(
      <SessionProvider>
        <Probe />
      </SessionProvider>,
    );
    // The sync 401 was only a replaced cookie: the check said yes, and sync works again.
    await waitFor(() => {
      expect(server.syncs()).toBe(2);
    });
    expect(server.asked()).toBe(2);
    await act(async () => {
      await current().refresh();
    });
    expect(current().status).toBe("signedOut");
    expect(current().signedOutReason).toBe(null);
  });

  it("with no copy left on the phone, a sync 401 is dropped", async () => {
    const server = serverAnswers(["yes", "hold", "offline", "no"]);
    render(
      <SessionProvider>
        <Probe />
      </SessionProvider>,
    );
    await waitFor(() => {
      expect(server.asked()).toBe(2);
    });
    // Another tab signed out and deleted the copy; then this one asks, with no signal.
    await wipeLocalData();
    await act(async () => {
      await current().refresh();
    });
    expect(current().status).toBe("signedOut");
    await act(async () => {
      await current().refresh();
    });
    expect(server.asked()).toBe(4);
    expect(current().signedOutReason).toBe(null);
  });

  it("a check replaced by an ask that gets no signal does not block the next check", async () => {
    const server = serverAnswers(["yes", "hold", "offline", "no"]);
    render(
      <SessionProvider>
        <Probe />
      </SessionProvider>,
    );
    await waitFor(() => {
      expect(server.asked()).toBe(2);
    });
    // The newer ask gets no answer, so sync runs from the phone's copy, and gets another 401.
    // The old check is still out, and its answer will not be used.
    await act(async () => {
      await current().refresh();
    });
    await waitFor(() => {
      expect(server.asked()).toBe(4);
    });
    await waitFor(() => {
      expect(current().signedOutReason).toBe("ended");
    });
  });

  it("a 401 says the session ended, however many asks came between it and the check", async () => {
    const server = serverAnswers(["yes", "hold", "hold", "no"]);
    render(
      <SessionProvider>
        <Probe />
      </SessionProvider>,
    );
    await waitFor(() => {
      expect(server.asked()).toBe(2);
    });
    let between: Promise<void> = Promise.resolve();
    act(() => {
      between = current().refresh();
    });
    // The check ends first, out of date; then a third ask replaces the second.
    await act(async () => {
      server.held.get(2)?.(unauthorized());
      await new Promise((r) => setTimeout(r, 30));
      await current().refresh();
    });
    expect(current().status).toBe("signedOut");
    expect(current().signedOutReason).toBe("ended");
    await act(async () => {
      server.held.get(3)?.(json(200, me));
      await between;
    });
    expect(current().status).toBe("signedOut");
  });

  it("a sync 401 that lands together with a sign-out keeps the reason the person chose", async () => {
    // The sign-out is made 0, 1, 2 ... steps of the browser's promise queue after the 401 arrives,
    // so it falls before, between and after every step the 401 takes through the sync code.
    const wrong: number[] = [];
    for (let steps = 0; steps <= 24; steps += 1) {
      let asked = 0;
      let refuseSync: (() => void) | null = null;
      vi.stubGlobal(
        "fetch",
        vi.fn((url: string) => {
          if (url.startsWith("/api/me")) {
            asked += 1;
            return Promise.resolve(asked === 1 ? json(200, me) : unauthorized());
          }
          return new Promise<Response>((resolve) => {
            refuseSync = () => {
              resolve(unauthorized());
            };
          });
        }),
      );
      const view = render(
        <SessionProvider>
          <Probe />
        </SessionProvider>,
      );
      const refuse = await waitFor(() => {
        if (refuseSync === null) throw new Error("Sync has not asked yet.");
        return refuseSync;
      });
      await act(async () => {
        refuse();
        for (let i = 0; i < steps; i += 1) await Promise.resolve();
        current().markSignedOut("thisPhone");
        await new Promise((r) => setTimeout(r, 30));
      });
      if (current().signedOutReason !== "thisPhone") wrong.push(steps);
      view.unmount();
      await wipeLocalData();
    }
    expect(wrong).toEqual([]);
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

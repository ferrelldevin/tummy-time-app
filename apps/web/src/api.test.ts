import { afterEach, describe, expect, it, vi } from "vitest";
import { API_REQUEST_HEADER, logEntrySchema } from "@tummy/shared";
import { apiCall } from "./api";

/** The request apiCall builds, with fetch stubbed. Made-up data only. */

const ENTRY = {
  id: "0d3e5a10-0000-4000-8000-e00000000001",
  startedAt: "2026-11-10T09:00:00.000Z",
  durationSeconds: 300,
  rev: 2,
  deletedAt: null,
  caregiverId: null,
};

afterEach(() => {
  vi.unstubAllGlobals();
});

function stubFetch() {
  const fetch = vi.fn<(input: RequestInfo | URL, init?: RequestInit) => Promise<Response>>(() =>
    Promise.resolve(Response.json(ENTRY)),
  );
  vi.stubGlobal("fetch", fetch);
  return fetch;
}

function headersOf(fetch: ReturnType<typeof stubFetch>): Headers {
  return new Headers(fetch.mock.calls[0]?.[1]?.headers);
}

describe("apiCall", () => {
  it("sends If-Match: * only when asked, for an edit (ADR 0016)", async () => {
    const fetch = stubFetch();
    const body = { startedAt: ENTRY.startedAt, durationSeconds: 300 };
    await apiCall(`/api/logs/${ENTRY.id}`, logEntrySchema, { method: "PUT", body, ifMatch: "*" });
    const headers = headersOf(fetch);
    expect(headers.get("if-match")).toBe("*");
    expect(headers.get(API_REQUEST_HEADER)).not.toBeNull();
  });

  it("sends no If-Match on a plain PUT (a new entry, or Undo)", async () => {
    const fetch = stubFetch();
    const body = { startedAt: ENTRY.startedAt, durationSeconds: 300 };
    await apiCall(`/api/logs/${ENTRY.id}`, logEntrySchema, { method: "PUT", body });
    expect(headersOf(fetch).has("if-match")).toBe(false);
  });

  it("reads a 412 as precondition_failed", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(() =>
        Promise.resolve(
          Response.json(
            {
              error: {
                code: "precondition_failed",
                message: "That entry is no longer there to change.",
              },
            },
            { status: 412 },
          ),
        ),
      ),
    );
    const result = await apiCall(`/api/logs/${ENTRY.id}`, logEntrySchema, {
      method: "PUT",
      body: { startedAt: ENTRY.startedAt, durationSeconds: 300 },
      ifMatch: "*",
    });
    expect(result).toEqual({ ok: false, error: "precondition_failed" });
  });
});

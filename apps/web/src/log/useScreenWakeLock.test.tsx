import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useScreenWakeLock } from "./useScreenWakeLock";

/** A stand-in for one lock the browser hands out. */
function fakeSentinel() {
  const sentinel = {
    released: false,
    release: vi.fn(() => {
      sentinel.released = true;
      return Promise.resolve();
    }),
  };
  return sentinel;
}

let sentinels: ReturnType<typeof fakeSentinel>[] = [];
let request: ReturnType<typeof vi.fn>;
let visibility: DocumentVisibilityState = "visible";

function installWakeLock(answer?: () => Promise<unknown>) {
  request = vi.fn(
    answer ??
      (() => {
        const s = fakeSentinel();
        sentinels.push(s);
        return Promise.resolve(s);
      }),
  );
  Object.defineProperty(navigator, "wakeLock", { configurable: true, value: { request } });
}

function setVisibility(state: DocumentVisibilityState) {
  visibility = state;
  document.dispatchEvent(new Event("visibilitychange"));
}

/** Lets the request's promise settle. */
async function settle() {
  await act(async () => {
    await Promise.resolve();
  });
}

beforeEach(() => {
  sentinels = [];
  visibility = "visible";
  vi.spyOn(document, "visibilityState", "get").mockImplementation(() => visibility);
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  Reflect.deleteProperty(navigator, "wakeLock");
});

describe("keeping the screen on while the timer runs", () => {
  it("asks for nothing while the timer is not running", async () => {
    installWakeLock();
    renderHook(() => {
      useScreenWakeLock(false);
    });
    await settle();
    expect(request).not.toHaveBeenCalled();
  });

  it("asks for a screen lock when it starts and lets it go when it stops", async () => {
    installWakeLock();
    const { rerender } = renderHook(
      ({ on }) => {
        useScreenWakeLock(on);
      },
      { initialProps: { on: true } },
    );
    await settle();
    expect(request).toHaveBeenCalledWith("screen");
    expect(sentinels).toHaveLength(1);
    rerender({ on: false });
    expect(sentinels[0]?.release).toHaveBeenCalledOnce();
  });

  it("lets it go when the screen closes with the timer still running", async () => {
    installWakeLock();
    const { unmount } = renderHook(() => {
      useScreenWakeLock(true);
    });
    await settle();
    unmount();
    expect(sentinels[0]?.release).toHaveBeenCalledOnce();
  });

  it("asks again when the app is visible again, after the browser dropped the lock", async () => {
    installWakeLock();
    renderHook(() => {
      useScreenWakeLock(true);
    });
    await settle();
    // The phone locks: the browser releases the lock by itself.
    const first = sentinels[0];
    if (!first) throw new Error("no lock");
    first.released = true;
    act(() => {
      setVisibility("hidden");
    });
    expect(request).toHaveBeenCalledTimes(1);
    act(() => {
      setVisibility("visible");
    });
    await settle();
    expect(request).toHaveBeenCalledTimes(2);
    expect(sentinels).toHaveLength(2);
  });

  it("does not ask twice while it still holds a lock", async () => {
    installWakeLock();
    renderHook(() => {
      useScreenWakeLock(true);
    });
    await settle();
    act(() => {
      setVisibility("visible");
    });
    await settle();
    expect(request).toHaveBeenCalledTimes(1);
  });

  it("lets go of a lock that arrives after the timer already stopped", async () => {
    let resolve: (s: unknown) => void = () => undefined;
    const late = fakeSentinel();
    installWakeLock(
      () =>
        new Promise((r) => {
          resolve = r;
        }),
    );
    const { rerender } = renderHook(
      ({ on }) => {
        useScreenWakeLock(on);
      },
      { initialProps: { on: true } },
    );
    rerender({ on: false });
    resolve(late);
    await settle();
    expect(late.release).toHaveBeenCalledOnce();
  });

  it("does nothing, and shows nothing, where the browser refuses", async () => {
    installWakeLock(() => Promise.reject(new DOMException("Not allowed", "NotAllowedError")));
    const { unmount } = renderHook(() => {
      useScreenWakeLock(true);
    });
    await settle();
    expect(request).toHaveBeenCalledOnce();
    unmount();
  });

  it("does nothing where the browser has no wake lock at all", async () => {
    expect("wakeLock" in navigator).toBe(false);
    const { unmount } = renderHook(() => {
      useScreenWakeLock(true);
    });
    await settle();
    unmount();
  });
});

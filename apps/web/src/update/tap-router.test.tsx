import { act, cleanup, render, screen } from "@testing-library/react";
import { useEffect, useState } from "react";
import { BrowserRouter, Link, Route, Routes, useLocation, useNavigate } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { UpdateSafety } from "./can-update";
import { watchTaps } from "./tap";
import { createUpdater, TAP_HOLD_MS } from "./updater";

/**
 * A held tap with a real React Router Link (ADR 0025): the real updater, the real tap listener
 * and BrowserRouter, against a stand-in for the browser's service worker objects whose switch
 * happens when the test says. Checks that the move lands on the right address with what the
 * link carries, and that a link whose own onClick removes it (the install card closes itself)
 * still moves with the router, never with a full page load.
 */

class FakeWorker extends EventTarget {
  state: ServiceWorkerState = "installed";
  readonly messages: unknown[] = [];
  postMessage(message: unknown) {
    this.messages.push(message);
  }
}

class FakeRegistration extends EventTarget {
  installing: FakeWorker | null = null;
  waiting: FakeWorker | null = null;
  active: FakeWorker | null = null;
  update() {
    return Promise.resolve(this);
  }
}

class FakeContainer extends EventTarget {
  constructor(
    readonly registration: FakeRegistration,
    public controller: FakeWorker | null,
  ) {
    super();
  }
  register() {
    return Promise.resolve(this.registration);
  }
  takeCharge(worker: FakeWorker) {
    this.registration.waiting = null;
    this.registration.active = worker;
    worker.state = "activated";
    this.controller = worker;
    this.dispatchEvent(new Event("controllerchange"));
  }
}

const calm: UpdateSafety = {
  timerRunning: false,
  saving: false,
  unsent: 0,
  canSend: true,
  typedText: false,
  inStepFlow: false,
};

/** Where the router is, and the state the screen got. */
function Where() {
  const location = useLocation();
  return (
    <p data-testid="where">{`${location.pathname} ${JSON.stringify(location.state ?? null)}`}</p>
  );
}

/** Home: a link that carries state, and one that closes what holds it (like the install card). */
function Home() {
  const [open, setOpen] = useState(true);
  return (
    <>
      <Link to="/next" state={{ from: "/log" }}>
        Next
      </Link>
      {open ? (
        <Link
          to="/guide"
          onClick={() => {
            setOpen(false);
          }}
        >
          How to add it
        </Link>
      ) : null}
    </>
  );
}

let stopTaps: (() => void) | null = null;

/** Starts the tap listener with the router's navigate, as updates.ts and AppShell do. */
function Taps({ hold }: { hold: (target: string, go: () => void) => boolean }) {
  const navigate = useNavigate();
  useEffect(() => {
    stopTaps = watchTaps(
      document,
      () => window.location,
      hold,
      (target) => {
        void navigate(target);
      },
    );
    return () => {
      stopTaps?.();
    };
  }, [hold, navigate]);
  return null;
}

async function setup() {
  const registration = new FakeRegistration();
  const current = new FakeWorker();
  current.state = "activated";
  registration.active = current;
  const container = new FakeContainer(registration, current);
  const next = new FakeWorker();
  registration.waiting = next;
  let safety: UpdateSafety = calm;
  const timers: (() => void)[] = [];
  /** Where the page was, and its history state, when it reloaded. */
  const reloadedAt: { path: string; state: unknown }[] = [];
  const reload = vi.fn(() => {
    reloadedAt.push({
      path: window.location.pathname,
      state: (window.history.state as { usr?: unknown } | null)?.usr ?? null,
    });
  });
  const updater = createUpdater({
    container: container as unknown as ServiceWorkerContainer,
    safety: () => safety,
    reload,
    isOnline: () => true,
    win: new EventTarget(),
    doc: Object.assign(new EventTarget(), { visibilityState: "visible" as const }),
    setTimer: (fn) => {
      timers.push(fn);
      return fn;
    },
    clearTimer: (h) => {
      const i = timers.indexOf(h as () => void);
      if (i >= 0) timers.splice(i, 1);
    },
    setRepeat: () => null,
    clearRepeat: () => undefined,
  });
  // A version waiting at start would be applied at once (a fresh start). Hold that one back:
  // start with a timer running, then stop it.
  safety = { ...calm, timerRunning: true };
  await updater.start();
  safety = calm;
  render(
    <BrowserRouter>
      <Taps hold={updater.tapped} />
      <Where />
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/next" element={<p>Next screen</p>} />
        <Route path="/guide" element={<p>Guide screen</p>} />
      </Routes>
    </BrowserRouter>,
  );
  return {
    updater,
    next,
    reload,
    reloadedAt,
    timers,
    setSafety(patch: Partial<UpdateSafety>) {
      safety = { ...safety, ...patch };
    },
    letItSwitch() {
      act(() => {
        container.takeCharge(next);
      });
    },
    tap(name: string) {
      act(() => {
        screen.getByRole("link", { name }).click();
      });
    },
    stop() {
      updater.stop();
    },
  };
}

let current: Awaited<ReturnType<typeof setup>> | null = null;
beforeEach(() => {
  window.history.replaceState(null, "", "/");
});
afterEach(() => {
  current?.stop();
  current = null;
  cleanup();
  stopTaps = null;
});

const where = () => screen.getByTestId("where").textContent;

describe("a held tap on a real React Router Link", () => {
  it("does not move while held; after the switch it moves with the link's state, then reloads there", async () => {
    const s = (current = await setup());
    s.tap("Next");
    expect(s.next.messages).toEqual([{ type: "SKIP_WAITING" }]);
    expect(where()).toBe("/ null");
    expect(window.location.pathname).toBe("/");
    s.letItSwitch();
    expect(where()).toBe('/next {"from":"/log"}');
    expect(s.reloadedAt).toEqual([{ path: "/next", state: { from: "/log" } }]);
  });

  it("the tap is given up after the hold: the link's own move, with its state, and no reload", async () => {
    const s = (current = await setup());
    s.tap("Next");
    expect(s.timers).toHaveLength(1);
    act(() => {
      s.timers.shift()?.();
    });
    expect(where()).toBe('/next {"from":"/log"}');
    expect(s.reload).not.toHaveBeenCalled();
    expect(s.updater.getView().updating).toBe(false);
  });
});

describe("a held tap whose link's own onClick removed it (the install card closes itself)", () => {
  it("React Router ran the link's onClick, and the link is gone, but the router did not move", async () => {
    const s = (current = await setup());
    s.tap("How to add it");
    expect(screen.queryByRole("link", { name: "How to add it" })).toBeNull();
    expect(where()).toBe("/ null");
  });

  it("safe at the switch: moves with the router, then reloads at the tapped address", async () => {
    const s = (current = await setup());
    s.tap("How to add it");
    s.letItSwitch();
    expect(where()).toBe("/guide null");
    expect(s.reloadedAt).toEqual([{ path: "/guide", state: null }]);
  });

  it("not safe any more at the switch (a save started): moves with the router, no reload", async () => {
    const s = (current = await setup());
    s.tap("How to add it");
    s.setSafety({ saving: true });
    s.letItSwitch();
    expect(where()).toBe("/guide null");
    expect(s.reload).not.toHaveBeenCalled();
    expect(s.updater.getView().updating).toBe(false);
  });

  it(`the hold gives up after ${String(TAP_HOLD_MS)} ms: moves with the router, no reload`, async () => {
    const s = (current = await setup());
    s.tap("How to add it");
    s.setSafety({ saving: true });
    act(() => {
      s.timers.shift()?.();
    });
    expect(where()).toBe("/guide null");
    expect(s.reload).not.toHaveBeenCalled();
    // A late switch is like one from another tab: no reload now.
    s.letItSwitch();
    expect(s.reload).not.toHaveBeenCalled();
  });
});

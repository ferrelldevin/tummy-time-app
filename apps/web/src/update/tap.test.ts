import { afterEach, describe, expect, it, vi } from "vitest";
import { inAppTap, watchTaps } from "./tap";

/**
 * Which taps the updater may hold (ADR 0025), and how a held tap is let go later. Plain DOM
 * links here; the router's Link renders the same <a>.
 */

const here = {
  origin: window.location.origin,
  pathname: "/log/done",
  search: "",
};
/** Stands in for the router's navigate. */
const move = vi.fn();

let stops: (() => void)[] = [];
afterEach(() => {
  for (const stop of stops) stop();
  stops = [];
  document.body.innerHTML = "";
  move.mockReset();
});

function link(href: string, attrs: Record<string, string> = {}): HTMLAnchorElement {
  const a = document.createElement("a");
  a.setAttribute("href", href);
  for (const [k, v] of Object.entries(attrs)) a.setAttribute(k, v);
  const inner = document.createElement("span");
  inner.textContent = "See your log";
  a.append(inner);
  document.body.append(a);
  return a;
}

function click(el: Element, init: MouseEventInit = {}): MouseEvent {
  const event = new MouseEvent("click", { bubbles: true, cancelable: true, button: 0, ...init });
  el.dispatchEvent(event);
  return event;
}

describe("inAppTap: which taps count", () => {
  function tapOn(el: Element, init: MouseEventInit = {}) {
    const event = new MouseEvent("click", { bubbles: true, cancelable: true, button: 0, ...init });
    Object.defineProperty(event, "target", { value: el });
    return inAppTap(event, here);
  }

  it("a plain tap on a link to another screen of the app, also on something inside the link", () => {
    const a = link("/log?x=1#top");
    expect(tapOn(a)).toEqual({ link: a, target: "/log?x=1#top" });
    const inner = a.querySelector("span");
    expect(inner).not.toBeNull();
    if (inner !== null) expect(tapOn(inner)?.target).toBe("/log?x=1#top");
    expect(tapOn(link(`${window.location.origin}/lessons`))?.target).toBe("/lessons");
  });

  it.each<[string, MouseEventInit]>([
    ["Ctrl", { ctrlKey: true }],
    ["Cmd", { metaKey: true }],
    ["Shift", { shiftKey: true }],
    ["Alt", { altKey: true }],
    ["the middle button", { button: 1 }],
  ])("not with %s (a new tab or window, or a download)", (_name, init) => {
    expect(tapOn(link("/log"), init)).toBeNull();
  });

  it.each([
    ["another site", link("https://example.org/log")],
    ["a new tab", link("/log", { target: "_blank" })],
    ["a download", link("/log", { download: "" })],
    ["a part of this screen", link("/log/done#main")],
    ["this very screen", link("/log/done")],
    ["no address", document.createElement("a")],
    ["a phone number", link("tel:000")],
  ])("not a link to %s", (_name, a) => {
    expect(tapOn(a)).toBeNull();
  });

  it("not a click whose default is already stopped (the skip link, for one)", () => {
    const a = link("/log");
    const event = new MouseEvent("click", { bubbles: true, cancelable: true, button: 0 });
    Object.defineProperty(event, "target", { value: a });
    event.preventDefault();
    expect(inAppTap(event, here)).toBeNull();
  });

  it("not a click on something that is not in a link", () => {
    const b = document.createElement("button");
    document.body.append(b);
    expect(tapOn(b)).toBeNull();
  });
});

describe("watchTaps: holding a tap and letting it go", () => {
  it("a held tap does not move; go clicks the same link again and lets that click through", () => {
    let go: () => void = () => undefined;
    const hold = vi.fn((_target: string, g: () => void) => {
      go = g;
      return true;
    });
    stops.push(watchTaps(document, () => here, hold, move));
    const a = link("/log");
    // Stands in for the router's own handler, which moves only when the default is not stopped.
    const moves: boolean[] = [];
    a.addEventListener("click", (e) => {
      moves.push(!e.defaultPrevented);
      e.preventDefault();
    });
    const first = click(a);
    expect(hold).toHaveBeenCalledWith("/log", expect.any(Function));
    expect(first.defaultPrevented).toBe(true);
    expect(moves).toEqual([false]);
    go();
    expect(hold).toHaveBeenCalledTimes(1);
    expect(moves).toEqual([false, true]);
  });

  it("a tap the updater does not hold goes ahead untouched", () => {
    stops.push(
      watchTaps(
        document,
        () => here,
        () => false,
        move,
      ),
    );
    const a = link("/log");
    let stopped: boolean | null = null;
    a.addEventListener("click", (e) => {
      stopped = e.defaultPrevented;
      e.preventDefault();
    });
    click(a);
    expect(stopped).toBe(false);
  });

  it("taps that do not count never reach the updater", () => {
    const hold = vi.fn(() => true);
    stops.push(watchTaps(document, () => here, hold, move));
    const a = link("/log", { target: "_blank" });
    a.addEventListener("click", (e) => {
      e.preventDefault();
    });
    click(a);
    click(link("/log"), { ctrlKey: true });
    expect(hold).not.toHaveBeenCalled();
  });

  it("a link that left the screen while the tap waited: go moves with the router, never a full load", () => {
    let go: () => void = () => undefined;
    stops.push(
      watchTaps(
        document,
        () => here,
        (_t, g) => {
          go = g;
          return true;
        },
        move,
      ),
    );
    const a = link("/log");
    a.addEventListener("click", (e) => {
      e.preventDefault();
    });
    click(a);
    a.remove();
    go();
    expect(move).toHaveBeenCalledWith("/log");
  });

  it("stops hearing taps when asked", () => {
    const hold = vi.fn(() => true);
    const stop = watchTaps(document, () => here, hold, move);
    stop();
    const a = link("/log");
    a.addEventListener("click", (e) => {
      e.preventDefault();
    });
    click(a);
    expect(hold).not.toHaveBeenCalled();
  });
});

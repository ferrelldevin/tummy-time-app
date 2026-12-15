import { afterEach, describe, expect, it, vi } from "vitest";

// main.tsx starts the app as soon as it is imported. Every piece it starts is replaced here by a
// stand-in that writes down when it was called, so the test can check the order.
const calls: string[] = [];

vi.mock("react-dom/client", () => ({
  createRoot: () => {
    calls.push("render");
    return { render: () => undefined };
  },
}));
vi.mock("./install/install-prompt", () => ({
  listenForInstall: () => {
    calls.push("listenForInstall");
  },
}));
vi.mock("./update/updates", () => ({
  startUpdates: () => {
    calls.push("startUpdates");
  },
}));
vi.mock("./study/visits", () => ({
  startStudyVisits: () => undefined,
}));

afterEach(() => {
  document.body.innerHTML = "";
  calls.length = 0;
});

describe("starting the app (main.tsx)", () => {
  it("listens for the browser's install offer first, before the app draws or waits for anything", async () => {
    document.body.innerHTML = '<div id="root"></div>';
    await import("./main");
    await vi.waitFor(() => {
      expect(calls).toContain("render");
    });
    // The offer ("beforeinstallprompt") is sent once and can come early. The demo build waits
    // for its pretend API before it draws, so listening must come before that wait too: it is
    // the first thing start() does, in every build.
    expect(calls[0]).toBe("listenForInstall");
    expect(calls.filter((c) => c === "listenForInstall")).toHaveLength(1);
  });
});

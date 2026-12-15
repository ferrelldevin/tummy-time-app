import { describe, expect, it, vi } from "vitest";
import type { UpdateSafety } from "./can-update";
import {
  createDemoVersionCheck,
  type DemoVersionDeps,
  entryScript,
  entryScriptInHtml,
} from "./demo-version";

/**
 * The demo's version check (demo build only; the real app uses updater.ts). The page's main
 * script name stands for its build; a different name on the host means a newer demo.
 */

const SAFE: UpdateSafety = {
  timerRunning: false,
  saving: false,
  unsent: 0,
  canSend: true,
  typedText: false,
};

function makeDoc() {
  const target = new EventTarget();
  const doc = {
    visibilityState: "visible" as DocumentVisibilityState,
    addEventListener: target.addEventListener.bind(target),
    removeEventListener: target.removeEventListener.bind(target),
    show() {
      doc.visibilityState = "visible";
      target.dispatchEvent(new Event("visibilitychange"));
    },
    hide() {
      doc.visibilityState = "hidden";
      target.dispatchEvent(new Event("visibilitychange"));
    },
  };
  return doc;
}

function setup(over: Partial<DemoVersionDeps> & { host?: string | null } = {}) {
  const doc = makeDoc();
  let host: string | null = over.host === undefined ? "./assets/index-OLD.js" : over.host;
  let safety = SAFE;
  const reload = vi.fn();
  const latest = vi.fn(() => Promise.resolve(host));
  const check = createDemoVersionCheck({
    current: () => "./assets/index-OLD.js",
    latest,
    safety: () => safety,
    reload,
    isOnline: () => true,
    doc,
    ...over,
  });
  return {
    check,
    doc,
    reload,
    latest,
    publish(name: string) {
      host = name;
    },
    setSafety(next: Partial<UpdateSafety>) {
      safety = { ...SAFE, ...next };
    },
    /** Lets the check's fetch and the reload decision after it finish. */
    async settle() {
      for (let i = 0; i < 5; i += 1) await Promise.resolve();
    },
  };
}

describe("entryScript", () => {
  it("picks the main script out of a page's scripts", () => {
    expect(entryScript([null, "./assets/demo-server-1a.js", "./assets/index-BKH9goNh.js"])).toBe(
      "./assets/index-BKH9goNh.js",
    );
    expect(entryScript(["/assets/index-Ab_c-9.js"])).toBe("/assets/index-Ab_c-9.js");
  });

  it("finds none on a page that is not the app", () => {
    expect(entryScript([null, "https://example.test/other.js", "./index.js"])).toBeNull();
  });

  it("reads the main script from page text", () => {
    const html =
      '<!doctype html><html><head><script type="module" crossorigin src="./assets/index-NEW1.js"></script>' +
      '<link rel="modulepreload" href="./assets/Button-x.js"></head><body></body></html>';
    expect(entryScriptInHtml(html)).toBe("./assets/index-NEW1.js");
    expect(entryScriptInHtml("<p>Not found</p>")).toBeNull();
  });
});

describe("createDemoVersionCheck", () => {
  it("does nothing when the host still has the same build", async () => {
    const t = setup();
    await t.check.start();
    t.doc.hide();
    t.doc.show();
    await t.settle();
    expect(t.latest).toHaveBeenCalledTimes(2);
    expect(t.reload).not.toHaveBeenCalled();
  });

  it("reloads on start when the phone opened an older copy than the host has", async () => {
    const t = setup({ host: "./assets/index-NEW.js" });
    await t.check.start();
    expect(t.reload).toHaveBeenCalledTimes(1);
  });

  it("reloads when the app comes back to the front after a new demo was published", async () => {
    const t = setup();
    await t.check.start();
    t.doc.hide();
    t.publish("./assets/index-NEW.js");
    t.doc.show();
    await t.settle();
    expect(t.reload).toHaveBeenCalledTimes(1);
  });

  it("never reloads under a running timer, and waits for the next safe moment", async () => {
    const t = setup();
    await t.check.start();
    t.publish("./assets/index-NEW.js");
    t.setSafety({ timerRunning: true });
    t.doc.show();
    await t.settle();
    t.check.screenChanged();
    expect(t.reload).not.toHaveBeenCalled();
    // The timer stops; moving to another screen is the next safe moment.
    t.setSafety({});
    t.check.screenChanged();
    expect(t.reload).toHaveBeenCalledTimes(1);
  });

  it("never reloads over text the person typed", async () => {
    const t = setup({ host: "./assets/index-NEW.js" });
    t.setSafety({ typedText: true });
    await t.check.start();
    expect(t.reload).not.toHaveBeenCalled();
  });

  it("does not ask the host when offline, and shrugs off a failed fetch", async () => {
    const offline = setup({ host: "./assets/index-NEW.js", isOnline: () => false });
    await offline.check.start();
    expect(offline.latest).not.toHaveBeenCalled();
    expect(offline.reload).not.toHaveBeenCalled();

    const failing = setup({ latest: () => Promise.reject(new Error("network")) });
    await failing.check.start();
    expect(failing.reload).not.toHaveBeenCalled();
  });

  it("does not reload when the host answers with a page that is not the app", async () => {
    const t = setup({ host: null });
    await t.check.start();
    expect(t.reload).not.toHaveBeenCalled();
  });

  it("does not check or reload when it cannot tell which build it runs", async () => {
    const t = setup({ host: "./assets/index-NEW.js", current: () => null });
    await t.check.start();
    expect(t.latest).not.toHaveBeenCalled();
    expect(t.reload).not.toHaveBeenCalled();
  });

  it("stops listening when stopped", async () => {
    const t = setup();
    await t.check.start();
    t.check.stop();
    t.publish("./assets/index-NEW.js");
    t.doc.show();
    await t.settle();
    expect(t.latest).toHaveBeenCalledTimes(1);
    expect(t.reload).not.toHaveBeenCalled();
  });
});

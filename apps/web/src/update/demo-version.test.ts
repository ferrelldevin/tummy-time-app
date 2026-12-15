import { describe, expect, it, vi } from "vitest";
import type { UpdateSafety } from "./can-update";
import {
  BACK_OFF_MS,
  type Build,
  buildInHtml,
  buildKey,
  buildOf,
  createDemoVersionCheck,
  type DemoVersionDeps,
  entryScript,
  type Noted,
  sameBuild,
} from "./demo-version";

/**
 * The demo's version check (demo build only; the real app uses updater.ts). A build is the list
 * of assets/ files the page names plus its build label; the host serving a different one means
 * a newer demo.
 */

const SAFE: UpdateSafety = {
  timerRunning: false,
  saving: false,
  unsent: 0,
  canSend: true,
  typedText: false,
};

const PAGE = "https://demo.example/tummy/";

function build(names: string[], label: string | null = null): Build {
  return { label, assets: names.map((n) => `/tummy/assets/${n}`).sort() };
}

const OLD = build(["index-OLD.js", "Button-1.js", "index-A.css"]);
const NEW = build(["index-NEW.js", "Button-1.js", "index-A.css"]);

function makeTarget() {
  const target = new EventTarget();
  return {
    addEventListener: target.addEventListener.bind(target),
    removeEventListener: target.removeEventListener.bind(target),
    dispatchEvent: target.dispatchEvent.bind(target),
  };
}

function makeDoc() {
  const target = makeTarget();
  const doc = {
    visibilityState: "visible" as DocumentVisibilityState,
    addEventListener: target.addEventListener,
    removeEventListener: target.removeEventListener,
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

/**
 * One page of the demo. `session` is the sessionStorage stand-in shared by a page and the page
 * that its reload opens, as in a real browser tab.
 */
function setup(
  over: Partial<DemoVersionDeps> & { host?: Build | null; running?: Build; session?: Noted[] } = {},
) {
  const doc = makeDoc();
  const win = makeTarget();
  let host: Build | null = over.host === undefined ? OLD : over.host;
  const running = over.running ?? OLD;
  const session = over.session ?? [{}];
  let safety = SAFE;
  let now = 1_800_000_000_000;
  const reload = vi.fn();
  const beforeReload = vi.fn();
  const latest = vi.fn(() => Promise.resolve(host));
  const check = createDemoVersionCheck({
    current: () => running,
    latest,
    safety: () => safety,
    beforeReload,
    reload,
    isOnline: () => true,
    now: () => now,
    loadNoted: () => ({ ...session[0] }),
    saveNoted: (noted) => {
      session[0] = noted;
    },
    doc,
    win,
    ...over,
  });
  return {
    check,
    doc,
    win,
    reload,
    beforeReload,
    latest,
    session,
    publish(next: Build | null) {
      host = next;
    },
    setSafety(next: Partial<UpdateSafety>) {
      safety = { ...SAFE, ...next };
    },
    wait(ms: number) {
      now += ms;
    },
    /** Lets the check's fetch and the reload decision after it finish. */
    async settle() {
      for (let i = 0; i < 8; i += 1) await Promise.resolve();
    },
  };
}

describe("reading a build", () => {
  it("picks the main script out of a page's scripts", () => {
    expect(entryScript([null, "./assets/demo-server-1a.js", "./assets/index-BKH9goNh.js"])).toBe(
      "./assets/index-BKH9goNh.js",
    );
    expect(entryScript(["/assets/index-Ab_c-9.js"])).toBe("/assets/index-Ab_c-9.js");
    expect(entryScript([null, "https://example.test/other.js", "./index.js"])).toBeNull();
  });

  it("lists every assets/ file the page names, scripts, preloads and styles, with its label", () => {
    const html =
      '<!doctype html><html><head><meta name="tummy-build" content="abc1234" />' +
      '<link rel="manifest" href="./manifest.webmanifest" />' +
      '<script type="module" crossorigin src="./assets/index-NEW1.js"></script>' +
      '<link rel="modulepreload" href="./assets/Button-x.js">' +
      '<link rel="stylesheet" href="./assets/index-S1.css"></head><body></body></html>';
    expect(buildInHtml(html, PAGE)).toEqual({
      label: "abc1234",
      assets: [
        "/tummy/assets/Button-x.js",
        "/tummy/assets/index-NEW1.js",
        "/tummy/assets/index-S1.css",
      ],
    });
  });

  it("finds no build on a page that is not the app", () => {
    expect(buildInHtml("<p>Not found</p>", PAGE)).toBeNull();
    expect(buildInHtml('<link rel="stylesheet" href="./assets/x.css">', PAGE)).toBeNull();
  });

  it("reads the running page the same way, however its addresses are written", () => {
    document.head.innerHTML =
      '<script type="module" src="./assets/index-OLD.js"></script>' +
      '<link rel="modulepreload" href="https://demo.example/tummy/assets/Button-1.js">' +
      '<link rel="stylesheet" href="/tummy/assets/index-A.css">';
    expect(buildOf(document, PAGE)).toEqual(OLD);
    document.head.innerHTML = "";
  });
});

describe("telling builds apart", () => {
  it("a change to the code alone is a new build", () => {
    expect(sameBuild(OLD, NEW)).toBe(false);
  });

  it("a change to the styles alone is a new build", () => {
    const stylesOnly = build(["index-OLD.js", "Button-1.js", "index-B.css"]);
    expect(sameBuild(OLD, stylesOnly)).toBe(false);
  });

  it("a different build label is a new build, even with the same files", () => {
    expect(sameBuild({ ...OLD, label: "abc1234" }, { ...OLD, label: "def5678" })).toBe(false);
    // A label on one side only says nothing.
    expect(sameBuild({ ...OLD, label: "abc1234" }, OLD)).toBe(true);
  });

  it("files the running page added for the screens it opened do not count as a change", () => {
    const opened = build([
      "index-OLD.js",
      "Button-1.js",
      "index-A.css",
      "Lessons-9.js",
      "Lessons-9.css",
    ]);
    expect(sameBuild(opened, OLD)).toBe(true);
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
    const t = setup({ host: NEW });
    await t.check.start();
    expect(t.reload).toHaveBeenCalledTimes(1);
  });

  it("reloads on start when only the styles changed", async () => {
    const t = setup({ host: build(["index-OLD.js", "Button-1.js", "index-B.css"]) });
    await t.check.start();
    expect(t.reload).toHaveBeenCalledTimes(1);
  });

  it("keeps the screen first: beforeReload runs right before the reload", async () => {
    const order: string[] = [];
    const t = setup({
      host: NEW,
      beforeReload: () => order.push("screen"),
      reload: () => order.push("reload"),
    });
    await t.check.start();
    expect(order).toEqual(["screen", "reload"]);
  });

  it("reloads when the app comes back to the front after a new demo was published", async () => {
    const t = setup();
    await t.check.start();
    t.doc.hide();
    t.publish(NEW);
    t.doc.show();
    await t.settle();
    expect(t.reload).toHaveBeenCalledTimes(1);
  });

  it("reloads when Safari brings the page back from its back/forward cache", async () => {
    const t = setup();
    await t.check.start();
    t.publish(NEW);
    t.win.dispatchEvent(Object.assign(new Event("pageshow"), { persisted: false }));
    await t.settle();
    expect(t.reload).not.toHaveBeenCalled();
    t.win.dispatchEvent(Object.assign(new Event("pageshow"), { persisted: true }));
    await t.settle();
    expect(t.reload).toHaveBeenCalledTimes(1);
  });

  it("one reload, even when the app is shown twice while the host is still answering", async () => {
    let answer: (b: Build) => void = () => undefined;
    const t = setup({
      latest: vi.fn(
        () =>
          new Promise<Build>((resolve) => {
            answer = resolve;
          }),
      ),
    });
    void t.check.start();
    t.doc.show();
    t.doc.show();
    answer(NEW);
    await t.settle();
    expect(t.reload).toHaveBeenCalledTimes(1);
  });

  it("never reloads under a running timer, and waits for the next return to the front", async () => {
    const t = setup();
    await t.check.start();
    t.publish(NEW);
    t.setSafety({ timerRunning: true });
    t.doc.show();
    await t.settle();
    expect(t.reload).not.toHaveBeenCalled();
    // The timer stops. Moving to another screen is not a reload moment in the demo: it would
    // undo the tap. The next return to the front is.
    t.setSafety({});
    t.doc.hide();
    t.doc.show();
    await t.settle();
    expect(t.reload).toHaveBeenCalledTimes(1);
  });

  it("never reloads over text the person typed or answers they picked", async () => {
    const t = setup({ host: NEW });
    t.setSafety({ typedText: true });
    await t.check.start();
    expect(t.reload).not.toHaveBeenCalled();
  });

  it("does not ask the host when offline, and shrugs off a failed fetch", async () => {
    const offline = setup({ host: NEW, isOnline: () => false });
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
    const t = setup({ host: NEW, current: () => null });
    await t.check.start();
    expect(t.latest).not.toHaveBeenCalled();
    expect(t.reload).not.toHaveBeenCalled();
  });

  it("stops listening when stopped", async () => {
    const t = setup();
    await t.check.start();
    t.check.stop();
    t.publish(NEW);
    t.doc.show();
    await t.settle();
    expect(t.latest).toHaveBeenCalledTimes(1);
    expect(t.reload).not.toHaveBeenCalled();
  });
});

describe("never a reload loop when the host's copies disagree", () => {
  it("reloads toward a build once; if the reload still brings the old page, it does not try again", async () => {
    // The check sees the new build, but the page load gets an older copy from the CDN.
    const session: Noted[] = [{}];
    const first = setup({ host: NEW, session });
    await first.check.start();
    expect(first.reload).toHaveBeenCalledTimes(1);

    const second = setup({ host: NEW, session }); // the reloaded page: still OLD
    await second.check.start();
    second.doc.hide();
    second.doc.show();
    await second.settle();
    expect(second.reload).not.toHaveBeenCalled();
  });

  it("does reload when a different new build appears", async () => {
    const session: Noted[] = [{}];
    await setup({ host: NEW, session }).check.start();
    const second = setup({ host: NEW, session });
    await second.check.start();
    second.publish(build(["index-NEWER.js", "Button-1.js", "index-A.css"]));
    second.doc.show();
    await second.settle();
    expect(second.reload).toHaveBeenCalledTimes(1);
  });

  it("tries the same build again once the host's copies have had time to agree", async () => {
    const session: Noted[] = [{}];
    await setup({ host: NEW, session }).check.start();
    const second = setup({ host: NEW, session });
    await second.check.start();
    expect(second.reload).not.toHaveBeenCalled();
    second.wait(BACK_OFF_MS);
    second.doc.show();
    await second.settle();
    expect(second.reload).toHaveBeenCalledTimes(1);
  });

  it("after an update, an old copy answering the check does not pull the page back", async () => {
    const session: Noted[] = [{}];
    // The page ran OLD (noted), then reloaded into NEW.
    const before = setup({ session });
    await before.check.start();
    before.publish(NEW);
    before.doc.show();
    await before.settle();
    expect(before.reload).toHaveBeenCalledTimes(1);

    const after = setup({ running: NEW, host: NEW, session });
    await after.check.start();
    after.publish(OLD); // another CDN copy, not yet refreshed
    after.doc.show();
    await after.settle();
    expect(after.reload).not.toHaveBeenCalled();
    expect(Object.keys(session[0] ?? {})).toEqual(
      expect.arrayContaining([buildKey(OLD), buildKey(NEW)]),
    );
  });
});

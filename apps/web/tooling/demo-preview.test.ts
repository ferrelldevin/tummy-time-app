import { describe, expect, it } from "vitest";
// The rule behind the last check in scripts/build-demo.mjs: the demo and its preview build must
// have no service worker (ADR 0010; docs/runbook.md, "Preview before promote").
import {
  demoBuild,
  PREVIEW_BASE,
  serviceWorkerFiles,
  storageProblems,
  STORED_NAMES,
  usesServiceWorker,
} from "./demo-build.mjs";
import { storageNames } from "../src/storage-names";

describe("the demo build's service worker check", () => {
  it("finds what vite-plugin-pwa writes, in any folder and with either slash", () => {
    expect(
      serviceWorkerFiles([
        "sw.js",
        "registerSW.js",
        "workbox-5ffe50d4.js",
        "nested/service-worker.js",
        "nested\\sw.js",
      ]),
    ).toEqual([
      "sw.js",
      "registerSW.js",
      "workbox-5ffe50d4.js",
      "nested/service-worker.js",
      "nested/sw.js",
    ]);
  });

  it("leaves the demo's own files alone", () => {
    expect(
      serviceWorkerFiles([
        "index.html",
        "manifest.webmanifest",
        "assets/index-abc123.js",
        "assets/answer-swap.js",
        "assets/sw-icon.png",
        "icons/icon-192.png",
      ]),
    ).toEqual([]);
  });
});

describe("the built scripts' service worker check", () => {
  it("finds a bundle that registers a worker, however it is spaced", () => {
    expect(
      usesServiceWorker([
        { name: "a.js", text: "navigator.serviceWorker.register('/sw.js')" },
        { name: "b.js", text: 'n.serviceWorker . register ("x.js",{scope:"/"})' },
        { name: "c.js", text: "if ('serviceWorker' in navigator) {}" },
      ]),
    ).toEqual(["a.js", "b.js"]);
  });

  it("finds the register call written with brackets or optional chaining", () => {
    expect(
      usesServiceWorker([
        { name: "a.js", text: 'navigator.serviceWorker["register"]("/sw.js")' },
        { name: "b.js", text: "navigator.serviceWorker?.['register']?.('/sw.js')" },
        { name: "c.js", text: 'navigator["serviceWorker"].register("/sw.js")' },
        { name: "d.js", text: "n.serviceWorker[`register`](u)" },
      ]),
    ).toEqual(["a.js", "b.js", "c.js", "d.js"]);
  });

  it("finds a worker registered through a copy of the container", () => {
    // The way apps/web/src/update/updater.ts registers: container.register(...), where
    // container is navigator.serviceWorker. A demo build must not reach the container at all.
    expect(
      usesServiceWorker([
        { name: "a.js", text: "const c = navigator.serviceWorker; c.register('/sw.js')" },
        { name: "b.js", text: "start({ container: navigator.serviceWorker })" },
      ]),
    ).toEqual(["a.js", "b.js"]);
  });

  it("leaves alone a feature test and words that only look alike", () => {
    expect(
      usesServiceWorker([
        { name: "a.js", text: "if ('serviceWorker' in navigator) {}" },
        { name: "b.js", text: 'const ok = "serviceWorker"in navigator' },
        { name: "c.js", text: "registry.register(name, value)" },
      ]),
    ).toEqual([]);
  });
});

describe("the demo build's options", () => {
  it("keeps the live demo as it was: any folder, dist-demo, no storage prefix", () => {
    expect(demoBuild(undefined)).toEqual({ base: "./", outDir: "dist-demo", storagePrefix: "" });
    expect(demoBuild("./")).toEqual({ base: "./", outDir: "dist-demo", storagePrefix: "" });
  });

  it("gives the preview its own folder and its own storage names", () => {
    expect(demoBuild(PREVIEW_BASE)).toEqual({
      base: "/tummy-time-app/preview/",
      outDir: "dist-demo-preview",
      storagePrefix: "preview-",
    });
  });

  it("refuses a base that is not a plain folder", () => {
    for (const bad of ["/", "", "preview/", "/tummy-time-app/preview", "/a/../b/", "/A/"]) {
      expect(() => demoBuild(bad)).toThrow(/DEMO_BASE/);
    }
  });
});

describe("the built demo's storage names check", () => {
  const built = (prefix: string) => [
    { name: "a.js", text: STORED_NAMES.map((n) => `k="${prefix}${n}";`).join("") },
  ];

  it("lists the same names as the app", () => {
    expect(Object.values(storageNames(""))).toEqual(STORED_NAMES);
  });

  it("passes a preview that keeps to its own names and a live demo that keeps to its own", () => {
    expect(storageProblems(built("preview-"), "preview-")).toEqual([]);
    expect(storageProblems(built(""), "")).toEqual([]);
  });

  it("stops a preview that lost its prefix", () => {
    expect(storageProblems(built(""), "preview-")).toEqual(
      STORED_NAMES.flatMap((n) => [
        `does not store under "preview-${n}"`,
        `still names the live demo's "${n}"`,
      ]),
    );
  });

  it("stops a live demo that took the preview's names", () => {
    expect(storageProblems(built("preview-"), "")).toHaveLength(STORED_NAMES.length);
  });
});

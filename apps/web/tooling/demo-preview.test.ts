import { describe, expect, it } from "vitest";
// The rule behind the last check in scripts/build-demo.mjs: the demo and its preview build must
// have no service worker (ADR 0010; docs/runbook.md, "Preview before promote").
import {
  demoBuild,
  PREVIEW_BASE,
  registersServiceWorker,
  serviceWorkerFiles,
  storageProblems,
  STORED_NAMES,
} from "../../../scripts/demo-preview.mjs";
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
      registersServiceWorker([
        { name: "a.js", text: "navigator.serviceWorker.register('/sw.js')" },
        { name: "b.js", text: 'n.serviceWorker . register ("x.js",{scope:"/"})' },
        { name: "c.js", text: "if ('serviceWorker' in navigator) {}" },
        { name: "d.js", text: "const s = navigator.serviceWorker; s.ready" },
      ]),
    ).toEqual(["a.js", "b.js"]);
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

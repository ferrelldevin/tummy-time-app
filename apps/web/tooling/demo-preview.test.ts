import { describe, expect, it } from "vitest";
// The rule behind the last check in scripts/build-demo.mjs: the demo and its preview build must
// have no service worker (ADR 0010; docs/runbook.md, "Preview before promote").
import { serviceWorkerFiles } from "../../../scripts/demo-preview.mjs";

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

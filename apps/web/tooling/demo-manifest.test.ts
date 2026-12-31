import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
// The rule behind scripts/build-demo.mjs's manifest step. Tested here because this is the
// nearest vitest project that picks up tooling tests. The demo browser tests also read the
// built file (e2e-demo/demo.spec.ts), so a build that skips this step fails there.
import { relativeManifest, rootAddresses } from "../../../scripts/demo-manifest.mjs";

const real = JSON.parse(
  readFileSync(join(import.meta.dirname, "..", "public", "manifest.webmanifest"), "utf8"),
) as Parameters<typeof relativeManifest>[0];

describe("the demo's manifest", () => {
  it("the real manifest starts at the root, which a demo in a folder cannot use", () => {
    expect(rootAddresses(real)).toEqual([
      "id",
      "/",
      "/",
      "/",
      "/icons/icon-192.png",
      "/icons/icon-512.png",
      "/icons/icon-maskable-512.png",
      // The Android shortcut (the demo build drops it: no page at that address on a static host).
      "/start-tummy-time",
      "/icons/shortcut-timer-96.png",
      "/icons/shortcut-timer-192.png",
    ]);
  });

  it("after the demo build's rewrite, no address starts at the root", () => {
    const demo = relativeManifest(real);
    expect(rootAddresses(demo)).toEqual([]);
    expect(demo.start_url).toBe("./");
    expect(demo.scope).toBe("./");
    expect(demo.icons?.map((i) => i.src)).toEqual(real.icons?.map((i) => `.${i.src}`));
  });

  it("drops id, which the standard reads from the host's root, so start_url names the app", () => {
    expect(real.id).toBe("/");
    expect("id" in relativeManifest(real)).toBe(false);
    expect(rootAddresses({ id: "./" })).toEqual(["id"]);
  });

  it("keeps everything else as it was, and leaves the real manifest alone", () => {
    const before = JSON.stringify(real);
    const demo = relativeManifest(real);
    expect(JSON.stringify(real)).toBe(before);
    expect(demo.name).toBe(real.name);
    expect(demo.theme_color).toBe(real.theme_color);
    expect(demo.icons?.map((i) => i.sizes)).toEqual(real.icons?.map((i) => i.sizes));
    expect(demo.icons?.map((i) => i.purpose)).toEqual(real.icons?.map((i) => i.purpose));
  });

  it("rewrites the other address members a manifest can have", () => {
    const demo = relativeManifest({
      shortcuts: [{ name: "Log", url: "/#/log", icons: [{ src: "/icons/s.png" }] }],
      screenshots: [{ src: "/shots/home.png" }],
      share_target: { action: "/share", method: "GET" },
      file_handlers: [{ action: "/open" }],
      protocol_handlers: [{ protocol: "web+tummy", url: "/p?u=%s" }],
    });
    expect(rootAddresses(demo)).toEqual([]);
    expect(demo.shortcuts).toEqual([
      { name: "Log", url: "./#/log", icons: [{ src: "./icons/s.png" }] },
    ]);
    expect(demo.share_target).toEqual({ action: "./share", method: "GET" });
  });

  it("the build's check finds a root address in a member the rewrite does not know", () => {
    const demo = relativeManifest({ start_url: "/", related: { help: "/help" } });
    expect(rootAddresses(demo)).toEqual(["/help"]);
    expect(rootAddresses({ extra: [{ src: "/a.png" }] })).toEqual(["/a.png"]);
  });

  it("stops on any text that starts with one slash, even one that is not an address", () => {
    // On purpose: the check cannot tell an address from other text, so it fails closed.
    expect(rootAddresses({ description: "/r/preemies group" })).toEqual(["/r/preemies group"]);
  });

  it("leaves relative, absolute and other-host addresses alone", () => {
    const demo = relativeManifest({
      start_url: "./",
      scope: "https://example.test/app/",
      icons: [{ src: "icons/a.png" }, { src: "//cdn.example.test/b.png" }],
    });
    expect(demo.start_url).toBe("./");
    expect(demo.scope).toBe("https://example.test/app/");
    expect(demo.icons?.map((i) => i.src)).toEqual(["icons/a.png", "//cdn.example.test/b.png"]);
    expect(rootAddresses(demo)).toEqual([]);
  });
});

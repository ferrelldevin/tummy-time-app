import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
// The rule behind scripts/build-demo.mjs's manifest step. Tested here because this is the
// nearest vitest project that picks up tooling tests.
import { relativeManifest, rootAddresses } from "../../../scripts/demo-manifest.mjs";

const real = JSON.parse(
  readFileSync(join(import.meta.dirname, "..", "public", "manifest.webmanifest"), "utf8"),
) as Parameters<typeof relativeManifest>[0];

describe("the demo's manifest", () => {
  it("the real manifest starts at the root, which a demo in a folder cannot use", () => {
    expect(rootAddresses(real).length).toBeGreaterThan(0);
  });

  it("after the demo build's rewrite, no address starts at the root", () => {
    const demo = relativeManifest(real);
    expect(rootAddresses(demo)).toEqual([]);
    expect(demo.start_url).toBe("./");
    expect(demo.scope).toBe("./");
    expect(demo.id).toBe("./");
    expect(demo.icons?.map((i) => i.src)).toEqual(real.icons?.map((i) => `.${i.src}`));
  });

  it("keeps everything else as it was, and leaves the real manifest alone", () => {
    const before = JSON.stringify(real);
    const demo = relativeManifest(real);
    expect(JSON.stringify(real)).toBe(before);
    expect(demo.name).toBe(real.name);
    expect(demo.theme_color).toBe(real.theme_color);
    expect(demo.icons?.map((i) => i.sizes)).toEqual(real.icons?.map((i) => i.sizes));
  });

  it("leaves an address that is already relative or absolute alone", () => {
    const demo = relativeManifest({
      start_url: "./",
      scope: "https://example.test/app/",
      icons: [{ src: "icons/a.png" }],
    });
    expect(demo.start_url).toBe("./");
    expect(demo.scope).toBe("https://example.test/app/");
    expect(demo.icons?.[0]?.src).toBe("icons/a.png");
  });
});

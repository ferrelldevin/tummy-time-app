import { describe, expect, it } from "vitest";
// The rules behind scripts/check-licenses.mjs (run in CI). Tested here because this is the
// nearest vitest project that picks up tooling tests.
import { isAllowedTool, PERMISSIVE } from "../../../scripts/license-rules.mjs";

describe("which tools-only licenses a package may use", () => {
  it("allows the named packages under their own license only", () => {
    expect(isAllowedTool("MPL-2.0", "axe-core")).toBe(true);
    expect(isAllowedTool("MPL-2.0", "@axe-core/playwright")).toBe(true);
    expect(isAllowedTool("MPL-2.0", "lightningcss")).toBe(true);
    expect(isAllowedTool("CC-BY-4.0", "caniuse-lite")).toBe(true);
    expect(isAllowedTool("Python-2.0", "argparse")).toBe(true);
    expect(isAllowedTool("CC-BY-4.0", "argparse")).toBe(false);
    expect(isAllowedTool("GPL-3.0", "axe-core")).toBe(false);
  });

  it("allows lightningcss's platform builds", () => {
    for (const name of [
      "lightningcss-linux-x64-gnu",
      "lightningcss-linux-x64-musl",
      "lightningcss-linux-arm64-gnu",
      "lightningcss-linux-arm-gnueabihf",
      "lightningcss-darwin-arm64",
      "lightningcss-darwin-x64",
      "lightningcss-win32-x64-msvc",
      "lightningcss-freebsd-x64",
      "lightningcss-android-arm64",
    ]) {
      expect(isAllowedTool("MPL-2.0", name), name).toBe(true);
    }
  });

  it("does not let in other packages whose names only start with an allowed name", () => {
    for (const [license, name] of [
      ["MPL-2.0", "axe-core-extra"],
      ["MPL-2.0", "lightningcss-plugin"],
      ["MPL-2.0", "lightningcss-linux"],
      ["MPL-2.0", "lightningcss-linux-x64-gnu-evil-extra"],
      ["MPL-2.0", "lightningcss-plan9-x64"],
      ["CC-BY-4.0", "caniuse-lite-fork"],
      ["Python-2.0", "argparse-extra"],
      ["CC-BY-4.0", "lightningcss-linux-x64-gnu"],
    ] as const) {
      expect(isAllowedTool(license, name), `${license} ${name}`).toBe(false);
    }
  });

  it("keeps copyleft and attribution licenses off the permissive list", () => {
    expect(PERMISSIVE.has("MIT")).toBe(true);
    for (const license of ["MPL-2.0", "CC-BY-4.0", "Python-2.0", "GPL-3.0"]) {
      expect(PERMISSIVE.has(license), license).toBe(false);
    }
  });

  it("allows LGPL only for sharp's libvips builds, which the Argos CLI uses in CI", () => {
    expect(isAllowedTool("LGPL-3.0-or-later", "@img/sharp-libvips-linux-x64")).toBe(true);
    expect(isAllowedTool("LGPL-3.0-or-later", "@img/sharp-libvips-linuxmusl-x64")).toBe(true);
    expect(isAllowedTool("LGPL-3.0-or-later", "@img/sharp-libvips-darwin-arm64")).toBe(true);
    expect(isAllowedTool("LGPL-3.0-or-later", "@img/sharp-libvips-linux-x64-evil")).toBe(false);
    expect(isAllowedTool("LGPL-3.0-or-later", "some-other-package")).toBe(false);
    expect(isAllowedTool("GPL-3.0", "@img/sharp-libvips-linux-x64")).toBe(false);
  });
});

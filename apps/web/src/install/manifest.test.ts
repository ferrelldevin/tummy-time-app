import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * The web app manifest and index.html take their colors from the design tokens. A color changed
 * in one place and not the other fails here.
 */
const webDir = join(import.meta.dirname, "../..");
const tokens = readFileSync(join(webDir, "src/design/tokens.css"), "utf8");
const html = readFileSync(join(webDir, "index.html"), "utf8");

interface ManifestIcon {
  src: string;
  sizes: string;
  type: string;
  purpose: string;
}
const manifest = JSON.parse(
  readFileSync(join(webDir, "public/manifest.webmanifest"), "utf8"),
) as Record<string, unknown> & { icons: ManifestIcon[] };

function token(name: string): string {
  const match = new RegExp(`${name}:\\s*(#[0-9a-fA-F]{6})\\s*;`).exec(tokens);
  if (!match?.[1]) throw new Error(`Missing token ${name}`);
  return match[1].toLowerCase();
}

/** Width and height from a PNG file's header. */
function pngSize(path: string): { width: number; height: number } {
  const bytes = readFileSync(path);
  expect(bytes.subarray(1, 4).toString("ascii"), path).toBe("PNG");
  return { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20) };
}

describe("web app manifest", () => {
  it("takes its theme color from --color-primary and its background from --color-bg", () => {
    expect(manifest.theme_color).toBe(token("--color-primary"));
    expect(manifest.background_color).toBe(token("--color-bg"));
  });

  it("index.html carries the same theme color and links the manifest", () => {
    const meta = /<meta name="theme-color" content="(#[0-9a-fA-F]{6})"/.exec(html);
    expect(meta?.[1]?.toLowerCase()).toBe(token("--color-primary"));
    expect(html).toContain('<link rel="manifest" href="/manifest.webmanifest" />');
  });

  it("opens at the start, on its own, within this site", () => {
    expect(manifest).toMatchObject({
      name: "TeleTummy",
      short_name: "TeleTummy",
      start_url: "/",
      scope: "/",
      display: "standalone",
    });
  });

  it("has 192 and 512 icons and a maskable 512, and each file is that size", () => {
    const wanted = [
      ["192x192", "any"],
      ["512x512", "any"],
      ["512x512", "maskable"],
    ];
    for (const [sizes, purpose] of wanted) {
      const icon = manifest.icons.find((i) => i.sizes === sizes && i.purpose === purpose);
      expect(icon, `${String(sizes)} ${String(purpose)}`).toBeDefined();
    }
    for (const icon of manifest.icons) {
      expect(icon.type).toBe("image/png");
      const [w, h] = icon.sizes.split("x").map(Number);
      expect(pngSize(join(webDir, "public", icon.src))).toEqual({ width: w, height: h });
    }
  });

  it("a long press on the Android icon offers Start tummy time, with its icon files the sizes they say", () => {
    const shortcuts = (manifest.shortcuts ?? []) as {
      name: string;
      url: string;
      icons: ManifestIcon[];
    }[];
    expect(shortcuts.map((s) => [s.name, s.url])).toEqual([
      ["Start tummy time", "/start-tummy-time"],
    ]);
    const icons = shortcuts[0]?.icons ?? [];
    // Android asks for at least 96 px.
    expect(icons.map((i) => i.sizes)).toContain("96x96");
    for (const icon of icons) {
      const [w, h] = icon.sizes.split("x").map(Number);
      expect(pngSize(join(webDir, "public", icon.src))).toEqual({ width: w, height: h });
    }
  });

  it("the store listing's large icon is kept beside the app, at 1024 px, and not served", () => {
    expect(pngSize(join(webDir, "store-assets/icon-1024.png"))).toEqual({
      width: 1024,
      height: 1024,
    });
  });

  it("index.html has the iPhone home screen icon (180 px) and title", () => {
    expect(html).toContain('<link rel="apple-touch-icon" href="/icons/apple-touch-icon.png" />');
    expect(html).toContain('<meta name="apple-mobile-web-app-title" content="TeleTummy" />');
    expect(pngSize(join(webDir, "public/icons/apple-touch-icon.png"))).toEqual({
      width: 180,
      height: 180,
    });
  });

  it("index.html uses the small cut of the logo for the browser tab", () => {
    expect(html).toContain('<link rel="icon" href="/icons/favicon.svg" type="image/svg+xml" />');
  });

  it.each(["icon.svg", "icon-maskable.svg", "favicon.svg", "shortcut-timer.svg"])(
    "%s is drawn only in the logo's token colors",
    (file) => {
      const svg = readFileSync(join(webDir, "public/icons", file), "utf8");
      const used = new Set([...svg.matchAll(/fill="(#[0-9a-fA-F]{6})"/g)].map((m) => m[1]));
      // The First lift mark: a white baby and a peach mat on a green tile.
      const allowed = new Set(
        ["--color-logo-tile", "--color-logo-figure", "--color-logo-mat"].map((n) => token(n)),
      );
      expect(used.size).toBeGreaterThan(0);
      for (const color of used) expect(allowed).toContain(color);
    },
  );
});

describe("index.html at a night launch", () => {
  /** A color token's value in the night theme (the prefers-color-scheme: dark block). */
  function nightToken(name: string): string {
    const night = tokens.slice(tokens.indexOf("@media (prefers-color-scheme: dark)"));
    const match = new RegExp(`${name}:\\s*(#[0-9a-fA-F]{6})\\s*;`).exec(night);
    if (!match?.[1]) throw new Error(`Missing night token ${name}`);
    return match[1].toLowerCase();
  }

  it("says the page has a night theme before any CSS arrives, so a dark phone does not flash white", () => {
    expect(html).toContain('<meta name="color-scheme" content="light dark" />');
    // Before the head's other tags, so the browser knows it from the start.
    expect(html.indexOf('name="color-scheme"')).toBeLessThan(html.indexOf('rel="manifest"'));
  });

  it("the night status bar color is the night ground color", () => {
    const meta =
      /<meta name="theme-color" media="\(prefers-color-scheme: dark\)" content="(#[0-9a-fA-F]{6})"/.exec(
        html,
      );
    expect(meta?.[1]?.toLowerCase()).toBe(nightToken("--color-bg"));
  });

  it("has no inline <style>: the security policy allows styles from our own files only", () => {
    // infra/nginx-security-headers.conf: style-src 'self'. An inline block would be refused.
    expect(html).not.toMatch(/<style[\s>]/);
  });
});

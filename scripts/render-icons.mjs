// Renders the app icons (PNG) from the placeholder SVGs in apps/web/public/icons (icon.svg, and
// icon-maskable.svg for Android), with the Chromium that Playwright uses. Run it again after
// changing an SVG, then commit the PNGs. Nothing from outside this repo is drawn: no fonts, no third-party art.
//
// Runs in: a terminal, in the repo folder.
//   node scripts/render-icons.mjs
// In the Claude cloud container, set PW_CHROMIUM_PATH to the preinstalled Chromium first.
import { readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join, resolve } from "node:path";

const webDir = resolve(import.meta.dirname, "../apps/web");
const iconsDir = join(webDir, "public/icons");
const storeDir = join(webDir, "store-assets");
// @playwright/test is a dependency of apps/web, so load it from there.
const { chromium } = createRequire(join(webDir, "package.json"))("@playwright/test");

const load = (file) =>
  `data:image/svg+xml;base64,${readFileSync(join(iconsDir, file)).toString("base64")}`;

// The maskable drawing is smaller on its tile, so the art stays inside the circle Android keeps.
const outputs = [
  { file: "icon-192.png", from: "icon.svg", size: 192 },
  { file: "icon-512.png", from: "icon.svg", size: 512 },
  { file: "icon-maskable-512.png", from: "icon-maskable.svg", size: 512 },
  // iPhone home screen. iOS rounds the corners itself.
  { file: "apple-touch-icon.png", from: "icon.svg", size: 180 },
  // The "Start tummy time" shortcut on a long press of the Android icon (manifest "shortcuts").
  { file: "shortcut-timer-96.png", from: "shortcut-timer.svg", size: 96 },
  { file: "shortcut-timer-192.png", from: "shortcut-timer.svg", size: 192 },
  // The large icon a store listing asks for (App Store 1024 px; Google Play takes 512 px, which
  // is icon-512). Not served by the app: it is kept beside it, in apps/web/store-assets.
  { file: "icon-1024.png", from: "icon.svg", size: 1024, dir: storeDir },
];

const executablePath = process.env.PW_CHROMIUM_PATH;
const browser = await chromium.launch(executablePath ? { executablePath } : {});
try {
  for (const { file, from, size, dir = iconsDir } of outputs) {
    const page = await browser.newPage({ viewport: { width: size, height: size } });
    await page.setContent(
      `<!doctype html><html><body style="margin:0"><img alt="" src="${load(from)}" width="${String(size)}" height="${String(size)}" style="display:block"></body></html>`,
    );
    await page.locator("img").evaluate((img) => img.decode());
    writeFileSync(join(dir, file), await page.screenshot({ type: "png" }));
    await page.close();
    console.log(`render-icons: wrote ${file} (${String(size)} x ${String(size)})`);
  }
} finally {
  await browser.close();
}

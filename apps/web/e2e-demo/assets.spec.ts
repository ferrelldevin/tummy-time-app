import { mkdirSync, readdirSync } from "node:fs";
import { resolve } from "node:path";
import { expect, test } from "@playwright/test";

/**
 * One picture of each photo and icon the app ships, for the "assets" build in Argos
 * (docs/visual-review.md). The screen tour shows them in place; this shows each one whole, so a
 * new or changed photo or logo is its own item to approve. Argos takes PNG, and the scene photos
 * are WebP, so the browser opens each file and saves what it draws. Phone size only: the files
 * are the same at every size.
 */

const PUBLIC = resolve(import.meta.dirname, "..", "public");
const OUT = resolve(import.meta.dirname, "..", "tour-shots", "assets");

const scenes = readdirSync(resolve(PUBLIC, "media", "scenes"))
  .filter((name) => name.endsWith("-960.webp"))
  .sort();
const icons = readdirSync(resolve(PUBLIC, "icons"))
  .filter((name) => /\.(png|svg)$/.test(name))
  .sort();

// Wide enough that Chromium shows a 960 px photo at full size instead of shrinking it to fit.
test.use({ viewport: { width: 1024, height: 1024 }, deviceScaleFactor: 1, isMobile: false });

test("every scene photo and icon, one picture each", async ({ page }, info) => {
  test.skip(info.project.name !== "android", "The files are the same at every phone size.");
  expect(scenes.length).toBeGreaterThan(0);
  expect(icons.length).toBeGreaterThan(0);
  mkdirSync(OUT, { recursive: true });

  for (const [folder, names] of [
    ["media/scenes", scenes],
    ["icons", icons],
  ] as const) {
    for (const name of names) {
      const response = await page.goto(`/${folder}/${name}`);
      expect(response?.ok(), `${folder}/${name} loads`).toBe(true);
      // Chromium shows an image file as one <img>, and an SVG file as its own <svg> document.
      const picture = name.endsWith(".svg") ? page.locator("svg").first() : page.locator("img");
      await expect(picture).toBeVisible();
      const label = `${folder.replace("/", "-")}-${name.replace(/\.[a-z]+$/, "")}`;
      await picture.screenshot({ path: resolve(OUT, `${label}.png`) });
    }
  }
});

import { readdirSync } from "node:fs";
import { resolve } from "node:path";
import { argosScreenshot } from "@argos-ci/playwright";
import { expect, test } from "@playwright/test";

/**
 * One picture of each photo and icon the app ships, sent to Argos under "assets/"
 * (docs/visual-review.md). The screen tour shows them in place; this shows each one whole, so a
 * new or changed photo or logo is its own item to approve. The browser opens each file and the
 * picture is taken of what it draws, so WebP photos work too. Phone size only: the files are the
 * same at every size. Each file is shown inside a small page of its own, because an SVG opened
 * on its own has no page head for Argos to steady it in.
 */

const PUBLIC = resolve(import.meta.dirname, "..", "public");

const scenes = readdirSync(resolve(PUBLIC, "media", "scenes"))
  .filter((name) => name.endsWith("-960.webp"))
  .sort();
const icons = readdirSync(resolve(PUBLIC, "icons"))
  .filter((name) => /\.(png|svg)$/.test(name))
  .sort();

// Wide enough that Chromium shows a 960 px photo at full size instead of shrinking it to fit.
// bypassCSP: argosScreenshot adds an inline script and style (see tour.spec.ts).
test.use({
  viewport: { width: 1024, height: 1024 },
  deviceScaleFactor: 1,
  isMobile: false,
  bypassCSP: true,
});

test("every scene photo and icon, one picture each", async ({ page }, info) => {
  test.skip(info.project.name !== "android", "The files are the same at every phone size.");
  expect(scenes.length).toBeGreaterThan(0);
  expect(icons.length).toBeGreaterThan(0);

  for (const [folder, names] of [
    ["media/scenes", scenes],
    ["icons", icons],
  ] as const) {
    for (const name of names) {
      const src = `/${folder}/${name}`;
      const response = await page.request.get(src);
      expect(response.ok(), `${src} loads`).toBe(true);
      // A plain page holding just this picture, served by the test, not the app.
      await page.route("**/__asset-frame", (route) =>
        route.fulfill({
          contentType: "text/html",
          body: `<!doctype html><html><head><title>${name}</title></head><body style="margin:0"><img src="${src}" alt=""></body></html>`,
        }),
      );
      await page.goto("/__asset-frame");
      const picture = page.locator("img");
      await expect(picture).toBeVisible();
      const width = await picture.evaluate((img: HTMLImageElement) => img.naturalWidth);
      expect(width, `${src} draws`).toBeGreaterThan(0);
      await page.unroute("**/__asset-frame");
      // The extension stays in the name, so icon.png and icon.svg are two items.
      await argosScreenshot(page, `assets/${folder.replace("/", "-")}-${name}`, {
        element: picture,
      });
    }
  }
});

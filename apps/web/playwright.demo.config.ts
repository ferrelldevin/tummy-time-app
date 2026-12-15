import { defineConfig, devices } from "@playwright/test";
import { PREVIEW_BASE } from "./tooling/demo-build.mjs";

// Browser tests for the client demo build (docs/demo.md): the whole click path on three phone
// sizes, axe on every screen, and no Content Security Policy errors. The demo has no server:
// `vite preview` only serves dist-demo with the same security headers as nginx.
// Run: pnpm test:e2e:demo  (Chromium preinstalled elsewhere: set PW_CHROMIUM_PATH.)
//
// The visual gate (ADR 0021, walkthrough chapter 38) runs here too: e2e-demo/visual.spec.ts
// walks every main screen at 360, 390 and 430 px wide, light and dark, plus two iPhones in
// WebKit, checks the layout, compares each whole screen with its approved picture in
// e2e-demo/visual-baselines/, and writes the review sheet (review-sheet/review-sheet.html).
//
// DEMO_PREVIEW=1 runs every demo test, the visual gate included, against the preview build
// (pnpm build:demo:preview), served from /tummy-time-app/preview/ as GitHub Pages serves it
// (docs/runbook.md, "Preview before promote"). The tests open "./" and fetch relative paths, so
// they work at either address.
const preview = process.env.DEMO_PREVIEW === "1";
const port = 4175;
const baseURL = `http://127.0.0.1:${String(port)}${preview ? PREVIEW_BASE : "/"}`;
const executablePath = process.env.PW_CHROMIUM_PATH;
// PW_CHROMIUM_PATH is a Chromium, so it is given to the Chromium projects only.
const chromium = executablePath ? { launchOptions: { executablePath } } : {};

const VISUAL = /visual\.spec\.ts/;

/** A Chromium phone for the visual gate: an Android phone at this size, in this theme. */
function visualPhone(width: number, height: number, colorScheme: "light" | "dark") {
  return {
    name: `v${String(width)}-${colorScheme}`,
    testMatch: VISUAL,
    use: {
      ...devices["Pixel 5"],
      ...chromium,
      viewport: { width, height },
      screen: { width, height },
      // Pictures are kept at CSS size (scale "css" below), so 1 is what is compared anyway.
      deviceScaleFactor: 1,
      colorScheme,
    },
  };
}

export default defineConfig({
  testDir: "./e2e-demo",
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: 0,
  // A GitHub runner has 4 cores; the visual gate adds 40 short walks.
  ...(process.env.CI ? { workers: 4 } : {}),
  reporter: "list",
  // Writes the one-page review sheet after every run, pass or fail (e2e-demo/visual-sheet.ts).
  globalTeardown: "./e2e-demo/visual-teardown.ts",
  // Approved pictures, one folder per project, committed. Only a PR Devin approves changes them
  // (docs/knowledge/definition-of-done.md); CI makes new ones (walkthrough chapter 38).
  snapshotPathTemplate: "{testDir}/visual-baselines/{projectName}/{arg}{ext}",
  expect: {
    toHaveScreenshot: {
      // A pixel counts as different when its color moves by more than 0.1 (Playwright's scale,
      // 0 to 1; its default is 0.2), and the screen fails when more than 10 pixels differ,
      // however tall it is. The pictures are made and compared on the same CI runner image, so
      // a screen that did not change stays within that (every unchanged screen on all eight
      // projects did, in the first CI run with these numbers), and one changed word goes far
      // over it: visual.spec.ts proves that on every run ("one changed word fails").
      threshold: 0.1,
      maxDiffPixels: 10,
      animations: "disabled",
      caret: "hide",
      scale: "css",
    },
  },
  use: {
    baseURL,
  },
  projects: [
    { name: "android", testIgnore: VISUAL, use: { ...devices["Pixel 5"], ...chromium } },
    {
      name: "small-phone",
      testIgnore: VISUAL,
      use: { ...devices["Pixel 5"], ...chromium, viewport: { width: 320, height: 640 } },
    },
    // A large phone (iPhone 15 Pro Max and Pixel 8 Pro class), in Chromium.
    {
      name: "large-phone",
      testIgnore: VISUAL,
      use: { ...devices["Pixel 5"], ...chromium, viewport: { width: 430, height: 932 } },
    },
    // The visual gate: three widths, light and dark, in Chromium.
    visualPhone(360, 780, "light"),
    visualPhone(360, 780, "dark"),
    visualPhone(390, 844, "light"),
    visualPhone(390, 844, "dark"),
    visualPhone(430, 932, "light"),
    visualPhone(430, 932, "dark"),
    // Safari's engine (WebKit) on two iPhones, light: every demo test, the visual gate included.
    { name: "iphone-13", use: { ...devices["iPhone 13"], colorScheme: "light" } },
    { name: "iphone-se", use: { ...devices["iPhone SE"], colorScheme: "light" } },
  ],
  webServer: {
    command: preview
      ? `node scripts/build-demo.mjs --preview && DEMO=1 DEMO_BASE=${PREVIEW_BASE} pnpm --filter @tummy/web exec vite preview --port ${String(port)}`
      : `node scripts/build-demo.mjs && DEMO=1 pnpm --filter @tummy/web exec vite preview --port ${String(port)}`,
    cwd: "../..",
    url: baseURL,
    reuseExistingServer: false,
    timeout: 120_000,
  },
});

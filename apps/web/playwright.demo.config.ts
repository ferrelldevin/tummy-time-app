import { createArgosReporterOptions } from "@argos-ci/playwright/reporter";
import { defineConfig, devices } from "@playwright/test";

// Browser tests for the client demo build (docs/demo.md): the whole click path on three phone
// sizes, axe on every screen, and no Content Security Policy errors. The demo has no server:
// `vite preview` only serves dist-demo with the same security headers as nginx.
// Run: pnpm test:e2e:demo  (Chromium preinstalled elsewhere: set PW_CHROMIUM_PATH.)
const executablePath = process.env.PW_CHROMIUM_PATH;
// Screens taken with argosScreenshot (Pixel 5 size only) go to Argos for visual review at the end
// of the run, but only when CI says to (docs/visual-review.md): ARGOS_UPLOAD is "true" when the
// change can alter a screen, the pull request is not a draft, and the ARGOS_TOKEN secret exists.
const uploadToArgos = process.env.ARGOS_UPLOAD === "true";

export default defineConfig({
  testDir: "./e2e-demo",
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: 0,
  reporter: [
    ["list"],
    ["@argos-ci/playwright/reporter", createArgosReporterOptions({ uploadToArgos })],
  ],
  use: {
    baseURL: "http://127.0.0.1:4175",
    // Argos's advice: render text the same way on every machine, so a diff is a real change.
    launchOptions: {
      args: ["--disable-lcd-text", "--font-render-hinting=none"],
      ...(executablePath ? { executablePath } : {}),
    },
  },
  projects: [
    { name: "android", use: { ...devices["Pixel 5"] } },
    { name: "small-phone", use: { ...devices["Pixel 5"], viewport: { width: 320, height: 640 } } },
    // A large phone (iPhone 15 Pro Max and Pixel 8 Pro class), in Chromium.
    { name: "large-phone", use: { ...devices["Pixel 5"], viewport: { width: 430, height: 932 } } },
  ],
  webServer: {
    command:
      "node scripts/build-demo.mjs && DEMO=1 pnpm --filter @tummy/web exec vite preview --port 4175",
    cwd: "../..",
    url: "http://127.0.0.1:4175",
    reuseExistingServer: false,
    timeout: 120_000,
  },
});

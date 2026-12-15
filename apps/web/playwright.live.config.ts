import { defineConfig, devices } from "@playwright/test";

// Checks the demo where people open it: the live GitHub Pages address, not a local build.
// It runs after every change to the live demo (.github/workflows/demo-live-check.yml) on a phone,
// an iPhone and a desktop screen, each in the day and the night theme, and keeps a picture of
// every screen it opens. Point it somewhere else with LIVE_URL (it must end in a slash).
// Run: LIVE_URL=https://ferrelldevin.github.io/tummy-time-app/ pnpm test:e2e:live
const executablePath = process.env.PW_CHROMIUM_PATH;
const baseURL = process.env.LIVE_URL ?? "https://ferrelldevin.github.io/tummy-time-app/";
const chromiumOnly = process.env.LIVE_CHROMIUM_ONLY === "1";

const looks = [
  { name: "phone", device: devices["Pixel 5"], viewport: { width: 390, height: 844 } },
  { name: "iphone", device: devices["iPhone 13"], viewport: undefined },
  { name: "desktop", device: devices["Desktop Chrome"], viewport: { width: 1280, height: 800 } },
] as const;

export default defineConfig({
  testDir: "./e2e-live",
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  // The live site is on the open internet; one retry keeps a dropped connection from
  // putting back a good demo. A real fault fails both tries.
  retries: 1,
  reporter: [["list"], ["html", { open: "never", outputFolder: "live-report" }]],
  outputDir: "live-results",
  use: {
    baseURL,
    ...(executablePath ? { launchOptions: { executablePath } } : {}),
  },
  projects: looks
    .filter((look) => !(chromiumOnly && look.name === "iphone"))
    .flatMap((look) =>
      (["light", "dark"] as const).map((colorScheme) => ({
        name: `${look.name}-${colorScheme === "light" ? "day" : "night"}`,
        use: {
          ...look.device,
          ...(look.viewport ? { viewport: look.viewport } : {}),
          colorScheme,
        },
      })),
    ),
});

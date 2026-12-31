import { defineConfig, devices } from "@playwright/test";

// The demo build in WebKit, the engine Safari uses on iPhone, at three iPhone sizes, day and
// night: a walk through the main screens with a picture of each for a person to look through.
// It is the engine, not a real iPhone: Playwright's WebKit has no notch (the safe-area insets
// are 0), no home-screen app mode and no real background, and its fonts come from Linux.
// Runs in CI (.github/workflows/webkit-walk.yml); no browser is installed on anyone's computer.
// Run: pnpm build:shared && pnpm --filter @tummy/web exec playwright test -c playwright.webkit.config.ts
const phones = [
  { name: "iphone-se", device: devices["iPhone SE (3rd gen)"] },
  { name: "iphone-13", device: devices["iPhone 13"] },
  { name: "iphone-15-pro-max", device: devices["iPhone 15 Pro Max"] },
] as const;

export default defineConfig({
  testDir: "./e2e-webkit",
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: 0,
  reporter: "list",
  use: { baseURL: "http://127.0.0.1:4176" },
  projects: phones.flatMap((phone) =>
    (["light", "dark"] as const).map((colorScheme) => ({
      name: `${phone.name}-${colorScheme === "light" ? "day" : "night"}`,
      // Reduced motion, so a picture never catches a screen halfway through its fade in.
      use: { ...phone.device, colorScheme, reducedMotion: "reduce" as const },
    })),
  ),
  webServer: {
    command:
      "node scripts/build-demo.mjs && DEMO=1 pnpm --filter @tummy/web exec vite preview --port 4176",
    cwd: "../..",
    url: "http://127.0.0.1:4176",
    reuseExistingServer: false,
    timeout: 120_000,
  },
});

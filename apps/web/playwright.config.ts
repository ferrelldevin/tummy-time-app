import { defineConfig, devices } from "@playwright/test";

// In CI the browser is installed with `playwright install`. In the Claude cloud container
// Chromium is preinstalled elsewhere; set PW_CHROMIUM_PATH to its executable to use it.
const executablePath = process.env.PW_CHROMIUM_PATH;

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: 0,
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  use: {
    ...devices["Pixel 5"],
    viewport: { width: 390, height: 844 },
    ...(executablePath ? { launchOptions: { executablePath } } : {}),
  },
  projects: [
    {
      // The built app, as a caregiver gets it. The style guide must NOT be here.
      name: "phone",
      testIgnore: /styleguide\.spec\.ts/,
      use: { baseURL: "http://127.0.0.1:4173" },
    },
    {
      // The development server, which is the only place /styleguide exists.
      name: "dev-phone",
      testMatch: /styleguide\.spec\.ts/,
      use: { baseURL: "http://127.0.0.1:5273" },
    },
  ],
  webServer: [
    {
      command: "pnpm --filter @tummy/api exec tsx src/server.ts",
      cwd: "../..",
      url: "http://127.0.0.1:3101/api/health",
      // The real family-code-pin provider. APP_ORIGIN is the built app's address below, the only
      // page that sends state-changing requests in these tests. CODE_LOOKUP_SECRET comes from the
      // environment (CI makes a fresh one per run; locally it is in .env).
      env: {
        API_PORT: "3101",
        // Warnings only, and piped into the job log (stdout below): a request refused for the rate
        // limit leaves a "rate limit reached" line naming the route, never the address.
        LOG_LEVEL: "warn",
        NODE_ENV: "test",
        APP_ORIGIN: "http://127.0.0.1:4173",
        AUTH_PROVIDER: "family-code-pin",
        // Every test reaches the API from 127.0.0.1, and the suite signs up more families than
        // the 20 an hour one address may make on a real server, so the last sign-ups were
        // refused. The test API gets its own budget; the API refuses this setting unless
        // NODE_ENV is test, so production stays at 20 (apps/api/src/env.ts, authRateLimits).
        AUTH_SIGN_UP_MAX: "200",
        // The same for the general limit, 300 requests a minute per address. Both browsers reach
        // the API from 127.0.0.1, so the whole suite shared one phone's budget: a run that logged
        // every request (Dec 31) sent 299 in its first minute, and the runs that failed refused
        // requests in that minute's last seconds (a sign-up that never reached "Who is using this
        // phone?", a Log that never loaded). Refused unless NODE_ENV is test (globalRateLimit).
        API_RATE_LIMIT_MAX: "3000",
      },
      stdout: "pipe",
      reuseExistingServer: false,
    },
    {
      // The built app, with its service worker. Built twice: the second build, labelled
      // "e2e-next", plays the next version for e2e/update.spec.ts, and only a browser carrying
      // that test's cookie is served it (e2e/next-build-preview.ts). Every other test gets dist/.
      command:
        "pnpm --filter @tummy/web exec vite build && TUMMY_BUILD_ID=e2e-next pnpm --filter @tummy/web exec vite build --outDir dist-e2e-next && pnpm --filter @tummy/web exec vite preview",
      cwd: "../..",
      url: "http://127.0.0.1:4173",
      env: { API_PORT: "3101", E2E_NEXT_BUILD_DIR: "dist-e2e-next" },
      reuseExistingServer: false,
      timeout: 180_000,
    },
    {
      command: "pnpm --filter @tummy/web exec vite",
      cwd: "../..",
      url: "http://127.0.0.1:5273",
      env: { API_PORT: "3101", WEB_PORT: "5273" },
      reuseExistingServer: false,
      timeout: 120_000,
    },
  ],
});

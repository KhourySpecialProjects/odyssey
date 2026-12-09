import { defineConfig, devices } from "@playwright/test";

/**
 * Read environment variables from file.
 * https://github.com/motdotla/dotenv
 */
// import dotenv from 'dotenv';
// import path from 'path';
// dotenv.config({ path: path.resolve(__dirname, '.env') });

const baseURL = process.env.E2E_BASE_URL ?? "https://dev.khouryodyssey.org";
const chromiumPath = process.env.PLAYWRIGHT_CHROMIUM_PATH;
// Chromium replaces Firefox when a binary path or E2E_BROWSER=chromium is set.
const useChromium = !!chromiumPath || process.env.E2E_BROWSER === "chromium";

/**
 * See https://playwright.dev/docs/test-configuration.
 */
export default defineConfig({
  testDir: "./e2e",
  /* Signs in the seeded roles on the local stack; a no-op unless E2E_TEST_SIGNIN=1. */
  globalSetup: "./e2e/global-setup.ts",
  /* Run tests in files in parallel */
  fullyParallel: true,
  /* Fail the build on CI if you accidentally left test.only in the source code. */
  forbidOnly: !!process.env.CI,

  /* Retry on CI only */
  retries: process.env.CI ? 2 : 0,

  /* Opt out of parallel tests on CI. */
  // becareful with CPU usage and increasing the number of workers to be used
  workers: process.env.CI ? "80%" : undefined,

  /* Reporter to use. See https://playwright.dev/docs/test-reporters */
  // need the JSON part to run tests across multple data combos
  reporter: [["html"], ["json", { outputFile: "./e2e/test-results.json" }]],
  /* Shared settings for all the projects below. See https://playwright.dev/docs/api/class-testoptions. */
  use: {
    /* Site under test: E2E_BASE_URL, dev by default. */
    baseURL,

    /* Collect trace when retrying the failed test. See https://playwright.dev/docs/trace-viewer */
    trace: "on-first-retry",
    screenshot: "only-on-failure",
  },

  timeout: 30000,

  /* Configure projects for major browsers */
  projects: [
    useChromium
      ? {
          name: "chromium",
          use: {
            ...devices["Desktop Chrome"],
            ...(chromiumPath && {
              launchOptions: {
                executablePath: chromiumPath,
                args: ["--no-sandbox"],
              },
            }),
          },
        }
      : {
          name: "firefox",
          use: { ...devices["Desktop Firefox"] },
        },

    // {
    //   name: "webkit",
    //   use: { ...devices["Desktop Safari"] },
    // },

    /* Test against mobile viewports. */
    // {
    //   name: 'Mobile Chrome',
    //   use: { ...devices['Pixel 5'] },
    // },
    // {
    //   name: 'Mobile Safari',
    //   use: { ...devices['iPhone 12'] },
    // },

    /* Test against branded browsers. */
    // {
    //   name: 'Microsoft Edge',
    //   use: { ...devices['Desktop Edge'], channel: 'msedge' },
    // },
    // {
    //   name: 'Google Chrome',
    //   use: { ...devices['Desktop Chrome'], channel: 'chrome' },
    // },
  ],

  /* Run your local dev server before starting the tests */
  // webServer: {
  //   command: 'npm run start',
  //   url: 'http://localhost:3000',
  //   reuseExistingServer: !process.env.CI,
  // },
});

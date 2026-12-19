import { defineConfig } from "@playwright/test";

const baseURL = "http://localhost:3191";

export default defineConfig({
  testDir: "tests/e2e",
  outputDir: ".next/e2e-results",
  workers: 1,
  use: {
    baseURL,
    serviceWorkers: "block",
    trace: "retain-on-failure",
    launchOptions: {
      executablePath: process.env.ADMIN_TEST_CHROME || undefined,
    },
  },
  webServer: {
    command:
      process.env.ADMIN_TEST_EXPORT === "1"
        ? "npm start -- --port 3191"
        : "next dev --port 3191",
    url: baseURL,
    reuseExistingServer: false,
    timeout: 120_000,
    env: { NEXT_PUBLIC_API_URL: "http://localhost:4000" },
  },
});

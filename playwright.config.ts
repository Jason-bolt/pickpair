import "dotenv/config";
import { defineConfig, devices } from "@playwright/test";

const PORT = 3100;
const url = `http://localhost:${PORT}`;

export default defineConfig({
  testDir: "./e2e",
  timeout: 90_000,
  fullyParallel: false,
  workers: 1,
  reporter: "list",
  globalSetup: "./e2e/global-setup.ts",
  use: { baseURL: url, trace: "retain-on-failure" },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    // Dev server: /dev/last-email (the test inbox) is disabled in production builds.
    command: `next dev -p ${PORT}`,
    url,
    timeout: 180_000,
    reuseExistingServer: false,
    env: {
      DATABASE_URL: process.env.TEST_DATABASE_URL!,
      BETTER_AUTH_URL: url,
      NEXT_PUBLIC_APP_URL: url,
      RESEND_API_KEY: "",
      NEXT_DIST_DIR: ".next-e2e",
    },
  },
});

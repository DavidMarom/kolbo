import { defineConfig, devices } from "@playwright/test";
import { STORE_URL } from "./tests/e2e/config";

export default defineConfig({
  testDir: "./tests/e2e",
  // Test files share one Store, so they run one at a time.
  workers: 1,
  forbidOnly: !!process.env.CI,
  use: {
    ...devices["Desktop Chrome"],
    baseURL: STORE_URL,
    locale: "he-IL",
    trace: "retain-on-failure",
  },
  webServer: {
    command: "npm run build && node tests/e2e/server.ts",
    url: `${STORE_URL}/api/health`,
    timeout: 180_000,
    gracefulShutdown: { signal: "SIGTERM", timeout: 5_000 },
  },
});

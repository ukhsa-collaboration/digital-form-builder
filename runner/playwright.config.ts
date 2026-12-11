import { defineConfig, devices } from "@playwright/test";
import dotenv from "dotenv";
import path from "path";

dotenv.config({ path: path.resolve(__dirname, "../.env.test") });

const PORT = 3009;
const isCI = !!process.env.CI;

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  workers: isCI ? 2 : undefined,
  retries: isCI ? 1 : 0,
  reporter: isCI ? [["github"], ["html", { open: "never" }]] : [["list"]],
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: "on-first-retry",
    screenshot: "only-on-failure",
    actionTimeout: isCI ? 15_000 : 0, // clicks, fills, check()
    navigationTimeout: 30_000, // goto / navigations
  },
  expect: { timeout: isCI ? 15_000 : 5_000 }, // default for every expect(...)
  timeout: 30_000, // per-test limit (default 30s)
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
    },
  ],
  webServer: {
    command: "./bin/e2e-server",
    url: `http://localhost:${PORT}/health-check`,
    timeout: 60_000, // wait up to 60s for the server to start
    reuseExistingServer: !isCI,
    stdout: isCI ? "ignore" : "pipe",
    stderr: isCI ? "ignore" : "pipe",
    env: {
      ...process.env,
      NODE_ENV: "test",
      PORT: String(PORT),
      ENABLE_MOCK_API: "true",
      SESSION_COOKIE_PASSWORD:
        "playwright-e2e-only-session-cookie-password-not-a-secret",
      LOG_LEVEL: "trace",
      DISABLE_LOG_REDACTION: "true",
      ALLOW_USER_TEMPLATES: "true",
      PREVIEW_MODE: "true",
    },
  },
});

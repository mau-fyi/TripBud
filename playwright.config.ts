import { defineConfig, devices } from "@playwright/test";

const port = Number(process.env.PLAYWRIGHT_PORT ?? 3100);
const baseURL = process.env.PLAYWRIGHT_BASE_URL ?? `http://127.0.0.1:${port}`;

export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: false,
  workers: 1,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? "github" : "list",
  use: {
    baseURL,
    trace: "on-first-retry",
  },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
    },
  ],
  webServer: process.env.PLAYWRIGHT_BASE_URL
    ? undefined
    : {
        command: `npx next start -p ${port} -H 127.0.0.1`,
        url: baseURL,
        reuseExistingServer: !process.env.CI,
        timeout: 120_000,
        env: {
          ...process.env,
          PORT: String(port),
          DB_DRIVER: process.env.DATABASE_URL ? "pg" : "pglite",
          PGLITE_DATA_DIR: process.env.PGLITE_DATA_DIR ?? ".pglite-e2e",
          BETTER_AUTH_SECRET:
            process.env.BETTER_AUTH_SECRET ??
            process.env.SESSION_SECRET ??
            "e2e-test-session-secret-at-least-32-chars",
          BETTER_AUTH_URL: baseURL,
          SESSION_COOKIE_SECURE: "false",
          AUTH_RATE_LIMIT_MAX: process.env.AUTH_RATE_LIMIT_MAX ?? "100",
        },
      },
});

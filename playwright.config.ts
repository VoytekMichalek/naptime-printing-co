import { defineConfig, devices } from "@playwright/test";
export default defineConfig({
  testDir: "./e2e",
  timeout: 60000,
  expect: { timeout: 10000 },
  retries: 0,
  workers: 1,
  fullyParallel: false,
  reporter: [["list"], ["html", { open: "never" }]],
  use: {
    baseURL: "http://localhost:3019",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
    { name: "mobile", use: { ...devices["Pixel 7"] } },
    {
      name: "webkit",
      testIgnore: "**/access.spec.ts",
      use: { ...devices["iPhone 13"] },
    },
  ],
  webServer: {
    command:
      process.env.CRM_ONLY === "1"
        ? "node scripts/e2e-server.mjs --crm"
        : "pnpm start:e2e",
    url: "http://localhost:3019/api/access/status",
    reuseExistingServer: false,
    timeout: 60000,
  },
});

import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "apps/web/e2e",
  timeout: 60_000,
  use: {
    ...devices["Desktop Chrome"],
    baseURL: "http://127.0.0.1:47231",
  },
  webServer: {
    command: "pnpm --filter @packpdf/web dev",
    url: "http://127.0.0.1:47231",
    reuseExistingServer: true,
    timeout: 120_000,
  },
});

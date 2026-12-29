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
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
    env: {
      ...process.env,
      VITE_DEV_AUTH_BYPASS: "true",
      VITE_ALLOWED_EMAIL_DOMAIN: "10pearls.com",
      VITE_MAX_IMAGES_PER_JOB: "100",
    },
  },
});

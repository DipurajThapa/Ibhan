import { randomUUID } from "node:crypto";
import { tmpdir } from "node:os";
import path from "node:path";
import { defineConfig, devices } from "@playwright/test";

// The suite writes accounts, agreements and payments. Never reuse a local server or its data.
process.env.ADMIN_PASSWORD = "Synthetic-admin-only";
process.env.RESIDENT_PASSWORD = "Synthetic-resident-only";

export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  retries: 0,
  workers: 1,
  reporter: "list",
  use: {
    baseURL: "http://127.0.0.1:3100",
    trace: "on-first-retry",
  },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
    },
  ],
  webServer: {
    command: "node node_modules/next/dist/bin/next start -p 3100 -H 127.0.0.1",
    url: "http://127.0.0.1:3100",
    reuseExistingServer: false,
    env: {
      DATABASE_PATH: path.join(tmpdir(), `ibhan-e2e-${randomUUID()}`, "test.db"),
      RESEND_API_KEY: "",
      GOOGLE_APPS_SCRIPT_WEBHOOK_URL: "",
      CRM_WEBHOOK_URL: "",
      IBHAN_UPI_VPA: "synthetic@invalid",
      IBHAN_DEMO_SEED: "true",
      CRON_SECRET: "",
      // Lets a spec act as visitors from different addresses (X-Forwarded-For), so
      // per-address sign-in limits apply per simulated person rather than to the
      // whole suite. Requests without the header still share one bucket.
      TRUSTED_PROXY_HOPS: "1",
    },
    timeout: 120000,
  },
});

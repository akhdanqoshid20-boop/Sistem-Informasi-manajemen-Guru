import { defineConfig } from "@playwright/test";

/** Butuh Supabase lokal yang menyala dan hasil `npm run build`. */
export default defineConfig({
  testDir: "tests/e2e", workers: 1, retries: 0, timeout: 120_000, reporter: "list",
  use: { baseURL: "http://127.0.0.1:3000", locale: "id-ID", timezoneId: "Asia/Jakarta", channel: process.env.PW_CHANNEL, screenshot: "only-on-failure", trace: "retain-on-failure" },
  webServer: { command: "npm run start", url: "http://127.0.0.1:3000/login", reuseExistingServer: true, timeout: 60_000 },
});

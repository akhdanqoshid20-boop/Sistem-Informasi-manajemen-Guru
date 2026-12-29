import { defineConfig } from "@playwright/test";

const LOKAL = process.env.UJI_LOKAL === "1", url = `http://127.0.0.1:${LOKAL ? 3210 : 3000}`;

/** Versi komputer diuji lewat npm run test:e2e:lokal. Versi online: butuh Supabase lokal yang menyala dan hasil `npm run build`. */
export default defineConfig({
  testDir: LOKAL ? "tests" : "tests/e2e", testMatch: "**/*.spec.ts", workers: 1, retries: 0, timeout: 120_000, reporter: "list",
  use: { baseURL: url, locale: "id-ID", timezoneId: "Asia/Jakarta", channel: process.env.PW_CHANNEL, screenshot: "only-on-failure", trace: "retain-on-failure" },
  webServer: { command: "npm run start", url: `${url}/login`, reuseExistingServer: true, timeout: 60_000 },
});

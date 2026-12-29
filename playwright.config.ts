import { defineConfig } from "@playwright/test";

const url = "http://127.0.0.1:3210";

/** Server tes dinyalakan oleh tests/lokal/e2e.mjs (npm run test:e2e). */
export default defineConfig({
  testDir: "tests", testMatch: "**/*.spec.ts", workers: 1, retries: 0, timeout: 120_000, reporter: "list",
  use: { baseURL: url, locale: "id-ID", timezoneId: "Asia/Jakarta", channel: process.env.PW_CHANNEL, screenshot: "only-on-failure", trace: "retain-on-failure" },
});

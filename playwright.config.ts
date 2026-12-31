import { defineConfig } from "@playwright/test";

const baseURL = "http://127.0.0.1:3197";

export default defineConfig({
  testDir: "./tests",
  testMatch: "**/*.e2e.ts",
  workers: 1,
  use: {
    baseURL,
    viewport: { width: 375, height: 812 },
    isMobile: true,
    hasTouch: true,
    timezoneId: "Asia/Shanghai",
  },
  webServer: {
    command: "node tests/server.mjs",
    env: { BETTER_AUTH_URL: baseURL, NODE_ENV: "production" },
    url: baseURL,
    gracefulShutdown: { signal: "SIGTERM", timeout: 10000 },
    timeout: 60000,
  },
});

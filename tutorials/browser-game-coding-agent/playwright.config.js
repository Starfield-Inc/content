import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "tests",
  timeout: 30_000,
  workers: 1,
  reporter: "list",
  use: {
    baseURL: "http://127.0.0.1:5141",
    channel: "chrome",
    viewport: { width: 1000, height: 640 },
  },
  webServer: {
    command: "npm run dev",
    url: "http://127.0.0.1:5141",
    reuseExistingServer: false,
    timeout: 30_000,
  },
});

import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: 'tests',
  workers: 1,
  reporter: 'list',
  timeout: 30000,
  use: { baseURL: 'http://127.0.0.1:5142', channel: 'chrome', viewport: { width: 800, height: 450 } },
  webServer: { command: 'npx vite --host 127.0.0.1 --port 5142 --strictPort', url: 'http://127.0.0.1:5142', reuseExistingServer: false }
});

import { defineConfig } from '@playwright/test';
export default defineConfig({
  testDir: 'e2e',
  workers: 1,
  forbidOnly: true,
  reporter: 'list',
  timeout: 30000,
  use: { baseURL: 'http://127.0.0.1:3137', viewport: { width: 1366, height: 900 } },
});

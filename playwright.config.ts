import { defineConfig } from '@playwright/test';
const baseURL = 'http://127.0.0.1:3187';
export default defineConfig({
  testDir: './tests/e2e', workers: 1, reporter: 'list',
  use: { baseURL, launchOptions: { executablePath: process.env.CHROMIUM_PATH } },
  webServer: {
    command: 'node node_modules/next/dist/bin/next start -H 127.0.0.1 -p 3187', url: baseURL,
    env: { FINANCE_API_BASE_URL: 'http://127.0.0.1:1', FINANCE_API_KEY: 'offline-test', NEXT_TELEMETRY_DISABLED: '1' },
  },
});

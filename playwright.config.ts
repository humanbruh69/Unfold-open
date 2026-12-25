import { defineConfig } from '@playwright/test'
import { existsSync } from 'node:fs'
export default defineConfig({
  testDir: './tests',
  testMatch: '**/*.spec.ts',
  workers: 1,
  timeout: 150000,
  expect: { timeout: 15000 },
  use: {
    baseURL: 'http://localhost:3105',
    launchOptions: {
      executablePath: existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined,
    },
    screenshot: 'only-on-failure',
  },
  webServer: {
    command: 'npm run start -- --port 3105',
    url: 'http://localhost:3105',
    reuseExistingServer: true,
    timeout: 120000,
  },
})

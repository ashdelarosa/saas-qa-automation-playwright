import { defineConfig, devices } from '@playwright/test';

const PORT = Number(process.env.PORT) || 3100;
const BASE_URL = process.env.BASE_URL || `http://localhost:${PORT}`;
const isCI = !!process.env.CI;

export default defineConfig({
  testDir: './tests',
  fullyParallel: true,
  forbidOnly: isCI,
  retries: isCI ? 1 : 0,
  workers: isCI ? 2 : undefined,
  globalTimeout: 60 * 60 * 1000, // one hour; the report is still written if a run hangs
  reporter: [['list'], ['html', { open: isCI ? 'never' : 'on-failure' }]],

  use: {
    baseURL: BASE_URL,
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
  },

  projects: [
    // Logs in once per tier and saves the sessions used by entitlement tests
    {
      name: 'setup',
      testMatch: /auth\.setup\.ts/,
    },
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
      dependencies: ['setup'],
    },
  ],

  // Starts the Quillmate mock before the tests and stops it afterwards.
  // Locally, an already-running mock (npm run mock) is reused.
  webServer: {
    command: 'npm run mock',
    url: `${BASE_URL}/health`,
    reuseExistingServer: !isCI,
    timeout: 30_000,
  },
});

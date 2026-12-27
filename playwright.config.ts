import { defineConfig, devices } from '@playwright/test';

const PORT = 4179;

/** The browser tests run on the test build, which has the test language. */
export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    ...devices['Desktop Chrome'],
    baseURL: `http://localhost:${PORT}`,
    viewport: { width: 360, height: 640 },
    hasTouch: true,
    trace: 'retain-on-failure',
  },
  webServer: {
    command: `npm run build:test && npx vite preview --outDir dist-test --port ${PORT} --strictPort`,
    port: PORT,
    reuseExistingServer: false,
  },
});

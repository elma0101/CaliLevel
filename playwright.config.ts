import { defineConfig, devices } from '@playwright/test';

const PORT = 4179;
/** A normal build with nothing approved, for e2e/normal-build.spec.ts. */
export const NORMAL_BUILD_URL = 'http://localhost:4178';

/** The browser tests run on a test build, which has the test language. In it, everything is a draft. */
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
  webServer: [
    {
      command: `npx vite build --mode diagnostics-nothing-approved --outDir dist-test && npx vite preview --outDir dist-test --port ${PORT} --strictPort`,
      port: PORT,
      reuseExistingServer: false,
    },
    {
      command: 'npx vite build --mode nothing-approved --outDir dist-normal && npx vite preview --mode nothing-approved --outDir dist-normal --port 4178 --strictPort',
      port: 4178,
      reuseExistingServer: false,
    },
  ],
});

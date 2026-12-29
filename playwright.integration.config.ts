import { chromium, defineConfig, devices } from '@playwright/test';
export default defineConfig({
  testDir: 'tests/integration',
  workers: 1,
  maxFailures: process.env.CI ? 1 : undefined,
  projects: [
    {
      name: 'phone',
      use: {
        viewport: { width: 390, height: 844 },
        isMobile: true,
        hasTouch: true,
      },
    },
    {
      name: 'tablet',
      use: {
        viewport: { width: 820, height: 1180 },
        isMobile: true,
        hasTouch: true,
      },
    },
    {
      name: 'iphone-webkit',
      use: {
        ...devices['iPhone 13'],
        browserName: 'webkit',
        launchOptions: {},
      },
    },
  ],
  use: {
    actionTimeout: 15000,
    locale: 'de-CH',
    timezoneId: 'Europe/Zurich',
    baseURL: 'http://127.0.0.1:4174',
    launchOptions: {
      executablePath:
        process.env.CHROMIUM_PATH ||
        (process.env.CI ? chromium.executablePath() : '/usr/bin/chromium'),
      args: ['--no-sandbox'],
    },
    trace: 'retain-on-failure',
  },
  webServer: [
    {
      command: 'node --experimental-strip-types tests/helpers/server.ts',
      url: 'http://127.0.0.1:4175/health',
      reuseExistingServer: false,
    },
    {
      command: 'npm run dev -- --port 4174 --strictPort',
      url: 'http://127.0.0.1:4174',
      reuseExistingServer: false,
      env: {
        VITE_APP_STAGE: 'test',
        BUDDY_TEST_API: 'http://127.0.0.1:4175',
        VITE_FIREBASE_API_KEY: 'demo-key',
        VITE_FIREBASE_AUTH_DOMAIN: 'demo-buddy-gym.firebaseapp.com',
        VITE_FIREBASE_PROJECT_ID: 'demo-buddy-gym',
        VITE_FIREBASE_APP_ID: 'demo-app',
        VITE_USE_FIREBASE_EMULATORS: 'true',
      },
    },
  ],
});

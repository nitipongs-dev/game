import { defineConfig } from '@playwright/test';

const port = 4174;

/** Plays the built game the way it is served, security headers included. */
export default defineConfig({
  testDir: 'tests/e2e',
  // Not *.test.ts, so that Vitest leaves these alone.
  testMatch: '**/*.e2e.ts',
  fullyParallel: true,
  workers: '100%',
  forbidOnly: !!process.env.CI,
  reporter: 'list',
  webServer: {
    command: `npm run build && npm run preview -- --port ${port} --strictPort`,
    port,
    reuseExistingServer: false,
  },
  timeout: 45_000,
  use: {
    baseURL: `http://localhost:${port}`,
    actionTimeout: 5_000,
    // A phone in Thailand, unless a test says otherwise.
    locale: 'th-TH',
    timezoneId: 'Asia/Bangkok',
    isMobile: true,
    hasTouch: true,
    // Cells that can be marked pulse. A test would wait forever for them to hold still.
    contextOptions: { reducedMotion: 'reduce' },
    // Desktop Linux may round letters to whole pixels. Phones do not.
    launchOptions: { args: ['--font-render-hinting=none'] },
  },
});

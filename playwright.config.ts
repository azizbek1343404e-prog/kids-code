import { defineConfig } from '@playwright/test';

const PORT = 3100;

/**
 * Browser tests run against a production build with its own empty database (tests/e2e/server.mjs).
 * The phone size is the default because most of our users have only a phone.
 */
export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: true,
  workers: 3,
  retries: 0,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: [['list']],
  use: {
    baseURL: `http://localhost:${PORT}`,
    viewport: { width: 360, height: 780 },
    hasTouch: true,
    isMobile: true,
    contextOptions: { reducedMotion: 'reduce' },
  },
  webServer: {
    command: 'node tests/e2e/server.mjs',
    url: `http://localhost:${PORT}/login`,
    timeout: 240_000,
    reuseExistingServer: false,
    gracefulShutdown: { signal: 'SIGTERM', timeout: 3000 },
    env: {
      PORT: String(PORT),
      APP_ENV: 'test',
      APP_URL: `http://localhost:${PORT}`,
      APP_SECRET: 'browser-test-secret-browser-test-secret',
      DATABASE_URL: 'file:./data/e2e/test.db',
      DATA_DIR: './data/e2e',
      SITES_HOST: `sites.localhost:${PORT}`,
      TRUSTED_PROXY_HOPS: '0',
      LAB_DEV_HOSTS: 'localhost:8101,localhost:8102,localhost:8103,localhost:8104',
      ANTHROPIC_API_KEY: '',
    },
  },
});

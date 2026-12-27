import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

const path = (relative: string) => fileURLToPath(new URL(relative, import.meta.url));

export default defineConfig({
  resolve: {
    alias: {
      '@': path('./src'),
      // The real package throws outside of a server component.
      'server-only': path('./tests/helpers/empty.ts'),
    },
  },
  test: {
    include: ['tests/unit/**/*.test.ts'],
    globalSetup: ['tests/helpers/global-setup.ts'],
    setupFiles: ['tests/helpers/setup.ts'],
    testTimeout: 20_000,
    env: {
      APP_ENV: 'test',
      APP_URL: 'http://localhost:3000',
      APP_SECRET: 'unit-test-secret-unit-test-secret-1234',
      // No test may reach the real service, whatever is set on this machine.
      ANTHROPIC_API_KEY: '',
      ANTHROPIC_BASE_URL: 'http://127.0.0.1:9',
    },
  },
});

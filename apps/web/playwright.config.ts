import { defineConfig, devices } from '@playwright/test';

// Ports differ from dev (5555, 3000) so e2e runs next to `pnpm dev`.
const API_PORT = 5556;
const WEB_PORT = 3100;
const API_URL = `http://localhost:${API_PORT}`;

export default defineConfig({
  testDir: 'e2e',
  forbidOnly: !!process.env.CI,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: `http://localhost:${WEB_PORT}`,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  // Never reuse a running server: a dev server points at Neon and real providers.
  webServer: [
    {
      // Starts a pgvector container (image pull on a cold machine), hence the long timeout.
      command: 'pnpm --filter @hush/api e2e:server',
      url: `${API_URL}/health`,
      reuseExistingServer: false,
      gracefulShutdown: { signal: 'SIGTERM', timeout: 30_000 },
      timeout: 300_000,
      env: {
        PORT: String(API_PORT),
        COOKIE_SECRET: 'e2e-cookie-secret-0123456789-abcdefghij', // not a secret: throwaway DB, mock providers
      },
    },
    {
      // API_URL is read at build time (next.config.ts rewrites).
      command: `pnpm exec next build && pnpm exec next start --port ${WEB_PORT}`,
      url: `http://localhost:${WEB_PORT}`,
      reuseExistingServer: false,
      gracefulShutdown: { signal: 'SIGTERM', timeout: 10_000 },
      timeout: 300_000,
      env: { API_URL },
    },
  ],
});

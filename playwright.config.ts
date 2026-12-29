import { defineConfig } from '@playwright/test';
import { availableParallelism } from 'node:os';

const port = 4383;
const baseURL = 'http://127.0.0.1:' + port;

export default defineConfig({
  testDir: './tests/browser',
  // Each spec uses isolated browser contexts and local, page-scoped API stubs.
  workers: Math.min(4, availableParallelism()),
  forbidOnly: true,
  reporter: 'list',
  use: {
    baseURL,
    reducedMotion: 'reduce',
    timezoneId: 'Asia/Kolkata',
    viewport: { width: 1280, height: 900 },
    serviceWorkers: 'block',
    launchOptions: { executablePath: process.env.BROWSER_EXECUTABLE_PATH },
    actionTimeout: 7000,
    trace: 'retain-on-failure',
  },
  webServer: {
    command: 'npm run start -- --port ' + port,
    env: { OPENAI_API_KEY: '', OPENAI_MODEL: '', WRANGLER_SEND_METRICS: 'false', NEXT_TELEMETRY_DISABLED: '1' },
    url: baseURL,
    reuseExistingServer: false,
    timeout: 60_000,
  },
});

import { defineConfig } from '@playwright/test';

const browserName = process.env.PW_ENGINE || 'chromium';
if (browserName !== 'chromium' && browserName !== 'webkit' && browserName !== 'firefox') {
  throw new Error('PW_ENGINE must be chromium, webkit or firefox.');
}
const port = 4383;
const baseURL = 'http://127.0.0.1:' + port;

export default defineConfig({
  testDir: './tests/browser',
  workers: 1,
  forbidOnly: true,
  reporter: 'list',
  use: {
    baseURL,
    browserName,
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
    env: {
      OPENAI_API_KEY: '',
      OPENAI_MODEL: '',
      WRANGLER_SEND_METRICS: 'false',
      NEXT_TELEMETRY_DISABLED: '1',
    },
    url: baseURL,
    reuseExistingServer: false,
    timeout: 60_000,
  },
});

import { defineConfig, devices } from '@playwright/test';

const target = process.env.PW_TARGET || 'fixture';
if (!['fixture', 'public'].includes(target)) throw new Error('PW_TARGET must be fixture or public');
const reportDir = process.env.PW_REPORT_DIR || 'reports/latest';
export default defineConfig({
  testDir: './tests',
  fullyParallel: false, workers: 1, retries: 0, repeatEach: 1,
  timeout: 30_000, globalTimeout: 120_000,
  expect: { timeout: 5_000 },
  forbidOnly: true,
  outputDir: reportDir + '/artifacts',
  reporter: [
    ['list'], ['json', { outputFile: reportDir + '/results.json' }],
    ['html', { outputFolder: reportDir + '/html', open: 'never' }],
    ['junit', { outputFile: reportDir + '/junit.xml' }]
  ],
  projects: [{ name: 'chromium', use: {
    ...devices['Desktop Chrome'],
    ...(process.env.PW_CHROMIUM_EXECUTABLE ? { launchOptions: { executablePath: process.env.PW_CHROMIUM_EXECUTABLE } } : {}),
    trace: 'retain-on-failure', screenshot: 'only-on-failure', video: 'off'
  }}],
  ...(target === 'fixture' ? { webServer: {
    command: 'node fixtures/server.mjs', url: 'http://127.0.0.1:8768/health',
    reuseExistingServer: false, timeout: 10_000
  }} : {})
});

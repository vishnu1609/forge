const { defineConfig, devices } = require('@playwright/test');

const live = !!process.env.BASE_URL, ci = !!process.env.CI;
const port = process.env.PORT || 8791;
const baseURL = process.env.BASE_URL || `http://localhost:${port}/`;
/* CHROME_PATH: use a Chrome that is already on this computer */
const chrome = process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {};

module.exports = defineConfig({
  testDir: './tests',
  timeout: ci ? 240000 : 30000,
  /* a build server has no graphics chip and draws the 3D slowly: wait longer there, check the same things */
  expect: { timeout: ci ? 20000 : 5000 },
  /* no retries on purpose: a test that fails sometimes is a bug to find, in the app or in the test */
  retries: 0,
  forbidOnly: ci,
  reporter: ci ? [['list'], ['blob']] : [['list']],
  snapshotPathTemplate: '{testDir}/visual/baseline/{arg}{ext}',
  use: { baseURL, trace: 'retain-on-failure', screenshot: 'only-on-failure', launchOptions: chrome },
  /* fullyParallel lets GitHub share single tests between machines, not whole files: one file holds more than half of them */
  projects: [
    { name: 'mobile', fullyParallel: ci, testIgnore: /visual/, use: { ...devices['Pixel 7'] } },
    { name: 'desktop', fullyParallel: ci, testIgnore: /visual|trust|secure|polish/, use: { ...devices['Desktop Chrome'] } },
    { name: 'visual', testMatch: /visual/, use: { ...devices['Desktop Chrome'], launchOptions: { ...chrome, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] } } }
  ],
  webServer: live ? undefined : {
    command: `python3 -m http.server ${port} --bind 127.0.0.1`,
    url: baseURL,
    reuseExistingServer: true, stderr: 'ignore'
  }
});

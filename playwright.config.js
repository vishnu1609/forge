const { defineConfig, devices } = require('@playwright/test');

const live = !!process.env.BASE_URL;
const port = process.env.PORT || 8791;
const baseURL = process.env.BASE_URL || `http://localhost:${port}/`;

module.exports = defineConfig({
  testDir: './tests',
  timeout: 30000,
  retries: live ? 1 : 0,
  reporter: [['list']],
  use: { baseURL, trace: 'retain-on-failure' },
  projects: [
    { name: 'mobile', use: { ...devices['Pixel 7'] } },
    { name: 'desktop', testIgnore: /trust/, use: { ...devices['Desktop Chrome'] } }
  ],
  webServer: live ? undefined : {
    command: `python3 -m http.server ${port} --bind 127.0.0.1`,
    url: baseURL,
    reuseExistingServer: true, stderr: 'ignore'
  }
});

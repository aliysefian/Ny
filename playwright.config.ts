import { defineConfig, devices } from '@playwright/test'

// E2E runs against a production build of real content + test-only fixtures (fake videos, a tiny PDF).
export default defineConfig({
  testDir: 'tests/e2e',
  outputDir: 'test-results',
  fullyParallel: true,
  retries: process.env.CI ? 1 : 0,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: { baseURL: 'http://localhost:4300', locale: 'fa-IR', trace: 'retain-on-failure' },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    command:
      'npx tsx scripts/make-fixtures.ts && CONTENT_DIR=.fixture/content PUBLIC_DIR=.fixture/public npx vite build --outDir dist-e2e --emptyOutDir && node scripts/serve-static.mjs dist-e2e 4300 /learn-site',
    url: 'http://localhost:4300/',
    reuseExistingServer: !process.env.CI,
    timeout: 180_000,
  },
})

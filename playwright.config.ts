import { defineConfig, devices } from '@playwright/test'

// E2E runs against production builds (vite build + prerender) of real content + test-only fixtures
// (fake videos, a tiny PDF): one at the domain root and one under /learn-site/ (a repository sub-path).
// A tiny server with S3-like behaviour (directory index, 404.html error document) serves both.
const SITE = 'https://learn.example.test/'
const FIXTURES = { CONTENT_DIR: '.fixture/content', PUBLIC_DIR: '.fixture/public' }
const root = (dir: string, env: string) =>
  `${env} npx vite build --outDir ${dir} --emptyOutDir && ${env} npx tsx scripts/prerender.ts ${dir}`

export default defineConfig({
  testDir: 'tests/e2e',
  outputDir: 'test-results',
  fullyParallel: true,
  retries: process.env.CI ? 1 : 0,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: { baseURL: 'http://localhost:4300', locale: 'fa-IR', trace: 'retain-on-failure' },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    command: [
      'npx tsx scripts/make-fixtures.ts',
      root('dist-e2e', `SITE_URL=${SITE}`),
      root('dist-e2e-sub', `BASE_PATH=/learn-site/ SITE_URL=${SITE}learn-site/`),
      'node scripts/serve-static.mjs dist-e2e 4300 /learn-site=dist-e2e-sub',
    ].join(' && '),
    env: FIXTURES,
    url: 'http://localhost:4300/',
    reuseExistingServer: !process.env.CI,
    timeout: 300_000,
  },
})

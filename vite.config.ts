import { fileURLToPath } from 'node:url'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vitest/config'
import { contentPlugin } from './scripts/vite-plugin-content.ts'

// Unit/integration tests run against .fixture/ (real content + fake videos), created by tests/unit/global-setup.ts.
if (process.env.VITEST) {
  process.env.CONTENT_DIR = '.fixture/content'
  process.env.PUBLIC_DIR = '.fixture/public'
}

// Real URLs (BrowserRouter) + one prerendered index.html per route (scripts/prerender.ts) so search engines
// can index every page. That needs an absolute base: "/" for a domain root (default), or e.g.
// BASE_PATH=/REPOSITORY/ for https://USER.github.io/REPOSITORY/.
export default defineConfig({
  base: process.env.BASE_PATH || '/',
  publicDir: process.env.PUBLIC_DIR ?? 'public',
  plugins: [react(), tailwindcss(), contentPlugin()],
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  build: { target: 'es2022', sourcemap: false },
  test: {
    environment: 'jsdom',
    globals: true,
    globalSetup: ['./tests/unit/global-setup.ts'],
    setupFiles: ['./tests/unit/setup.ts'],
    include: ['tests/unit/**/*.test.{ts,tsx}'],
    css: false,
  },
})

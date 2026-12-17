import { test as base } from '@playwright/test'

export { expect } from '@playwright/test'

/**
 * Pages are prerendered, so their content is visible before React has attached event handlers. Interactions
 * in that window are lost, exactly as they would be for a real visitor. Tests therefore wait until Layout
 * marks the document as hydrated (`<html data-hydrated>`) before they continue after `page.goto`.
 */
export const test = base.extend({
  page: async ({ page }, provide) => {
    const goto = page.goto.bind(page)
    page.goto = async (url, options) => {
      const response = await goto(url, options)
      await page.waitForFunction(() => document.documentElement.dataset.hydrated === 'true', undefined, { timeout: 15_000 })
      return response
    }
    await provide(page)
  },
})

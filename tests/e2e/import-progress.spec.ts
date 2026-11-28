import { test, expect } from '@playwright/test'

test('a multi-book import shows a running count, and books appear as they finish', async ({ page }) => {
  await page.goto('/')
  await page.getByTestId('import-input').setInputFiles(['tests/fixtures/plain.cbz'])
  await expect(page.getByTestId('book-card')).toHaveCount(1)
  await page.getByTestId('import-input').setInputFiles(['tests/fixtures/long.epub', 'tests/fixtures/novel.epub', 'tests/fixtures/doc.pdf', 'tests/fixtures/manga.cbz', 'tests/fixtures/long.pdf', 'tests/fixtures/rtl.epub'])
  await expect(page.getByTestId('import-button')).toContainText(/Importing \d of 6/)
  await page.screenshot({ path: `test-results/shots/import-progress-${test.info().project.name}.png` })
  await expect(page.getByTestId('book-card')).toHaveCount(7, { timeout: 30_000 })
  await expect(page.getByTestId('import-button')).toHaveText('Import')
})

import { test, expect, type Page } from '@playwright/test'

const sectionNames = (page: Page) => page.getByTestId('type-section').evaluateAll((els) => els.map((e) => e.getAttribute('data-type')))
async function seed(page: Page) {
  await page.goto('/')
  await page.getByTestId('import-input').setInputFiles(['tests/fixtures/long.epub', 'tests/fixtures/manga.cbz', 'tests/fixtures/plain.cbz', 'tests/fixtures/doc.pdf'])
  await expect(page.getByTestId('book-card')).toHaveCount(4)
}

test('All shows one section per type, in your chosen order; chips still narrow it to one type', async ({ page }) => {
  await seed(page)
  expect(await sectionNames(page)).toEqual(['novel', 'manga', 'comic', 'document']) // default order, empty types left out
  await expect(page.getByTestId('type-section').first()).toContainText('Novels')
  await page.screenshot({ path: `test-results/shots/type-sections-${test.info().project.name}.png` })

  // Move Manga to the top and Novels to the bottom.
  await page.getByTestId('settings-button').click()
  const order = page.getByRole('list', { name: 'Section order' }); await order.scrollIntoViewIfNeeded()
  await order.getByRole('button', { name: 'Move Manga up' }).click()
  for (let i = 0; i < 3; i++) await order.getByRole('button', { name: 'Move Novels down' }).click()
  await expect(order.getByRole('button', { name: 'Move Novels down' })).toBeDisabled() // at the bottom
  await page.getByRole('button', { name: 'Done' }).click()
  expect(await sectionNames(page)).toEqual(['manga', 'comic', 'document', 'novel'])
  await page.reload()
  await expect(page.getByTestId('book-card')).toHaveCount(4)
  expect(await sectionNames(page)).toEqual(['manga', 'comic', 'document', 'novel'])

  await page.getByRole('checkbox', { name: 'Manga' }).click()
  expect(await sectionNames(page)).toEqual(['manga'])
  await expect(page.getByTestId('book-card')).toHaveCount(1)
})

test('other tabs stay one plain grid', async ({ page }) => {
  await seed(page)
  await page.getByRole('tab', { name: /Not started/ }).click()
  await expect(page.getByTestId('type-section')).toHaveCount(0)
  await expect(page.getByTestId('book-card')).toHaveCount(4)
})

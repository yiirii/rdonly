import { test, expect, type Page } from '@playwright/test'

const isPhone = () => test.info().project.name === 'iphone'
async function group(page: Page, name: string) {
  await page.getByTestId('settings-button').click()
  const g = page.getByRole('group', { name }); await g.scrollIntoViewIfNeeded(); return g
}
const done = (page: Page) => page.getByRole('button', { name: 'Done' }).click()
async function seed(page: Page) {
  await page.goto('/')
  await page.getByTestId('import-input').setInputFiles(['tests/fixtures/plain.cbz', 'tests/fixtures/manga.cbz', 'tests/fixtures/long.epub'])
  await expect(page.getByTestId('book-card')).toHaveCount(3)
  await page.getByTestId('book-card').filter({ hasText: 'Long' }).click()
  await page.locator('[data-testid="novel"][data-cfi]').waitFor({ timeout: 15000 })
  await page.keyboard.press('ArrowRight'); await page.waitForTimeout(400); await page.keyboard.press('Escape')
  await expect(page.getByTestId('continue-card')).toBeVisible()
}

test('list view, labels, progress bars and cover style', async ({ page }) => {
  await seed(page)
  const lib = await group(page, 'Library')
  await lib.getByRole('radiogroup', { name: 'View' }).getByRole('radio', { name: 'List' }).click()
  await done(page)
  const card = page.getByTestId('book-card').first()
  const [cover, meta] = await Promise.all([card.locator('.book-cover').boundingBox(), card.locator('.book-meta').boundingBox()])
  expect(meta!.x).toBeGreaterThan(cover!.x + cover!.width - 1) // details beside the cover, not under it
  expect(cover!.width).toBeLessThan(80)
  await page.screenshot({ path: `test-results/shots/list-view-${test.info().project.name}.png` })

  const lib2 = await group(page, 'Library')
  await lib2.getByRole('radiogroup', { name: 'View' }).getByRole('radio', { name: 'Grid' }).click()
  await lib2.getByRole('radiogroup', { name: 'Under covers' }).getByRole('radio', { name: 'Nothing' }).click()
  await lib2.getByRole('switch', { name: 'Progress bars' }).click()
  await lib2.getByRole('radiogroup', { name: 'Cover style' }).getByRole('radio', { name: 'Clean' }).click()
  await done(page)
  await expect(page.getByTestId('book-card').first().locator('.book-meta')).toBeHidden()
  await expect(page.getByTestId('cover-progress')).toHaveCount(0)
  const spine = await page.locator('.book-cover').first().evaluate((el) => getComputedStyle(el, '::before').display)
  expect(spine).toBe('none')
  await page.screenshot({ path: `test-results/shots/clean-grid-${test.info().project.name}.png` })
})

test('Home: hide the Continue card, open on a chosen tab, remember the sort', async ({ page }) => {
  await seed(page)
  const lib = await group(page, 'Library')
  await lib.getByRole('switch', { name: 'Continue reading card' }).click()
  await lib.getByRole('combobox', { name: 'Open on' }).selectOption('reading')
  await done(page)
  await expect(page.getByTestId('continue-card')).toHaveCount(0)
  await page.getByTestId('sort-button').click(); await page.getByRole('menuitemradio', { name: 'Title A–Z' }).click()
  await page.reload()
  await expect(page.getByRole('tab', { name: /Reading/ })).toHaveAttribute('aria-selected', 'true')
  await expect(page.getByTestId('sort-button')).toContainText('Title A–Z')
  await expect(page.getByTestId('continue-card')).toHaveCount(0)
})

test('motion: Minimal turns playful motion into simple fades; hover lift can be switched off', async ({ page }) => {
  await seed(page)
  const m = await group(page, 'Motion & feel')
  await m.getByRole('radiogroup', { name: 'Animation' }).getByRole('radio', { name: 'Minimal' }).click()
  if (!isPhone()) await m.getByRole('switch', { name: 'Lift covers on hover' }).click()
  await done(page)
  await page.getByRole('button', { name: 'New collection' }).click()
  await page.getByLabel('Name', { exact: true }).fill('Calm'); await page.getByRole('button', { name: 'Create', exact: true }).click()
  await expect(page.getByRole('tab', { name: /Calm/ })).toBeVisible()
  await expect(page.getByTestId('tab-burst')).toHaveCount(0)
  if (!isPhone()) {
    const card = page.getByTestId('book-card').first(); await card.hover(); await page.waitForTimeout(400)
    expect(await card.locator('.book-cover').evaluate((el) => getComputedStyle(el).transform)).toMatch(/^(none|matrix\(1, 0, 0, 1, 0, 0\))$/)
  }
})

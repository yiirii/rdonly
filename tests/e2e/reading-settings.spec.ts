import { test, expect, type Page } from '@playwright/test'

async function reading(page: Page) {
  await page.getByTestId('settings-button').click()
  const g = page.getByRole('group', { name: 'Reading' }); await g.scrollIntoViewIfNeeded(); return g
}
const done = (page: Page) => page.getByRole('button', { name: 'Done' }).click()
const pageNo = (page: Page) => page.locator('[data-testid="comic-spread"][data-current="true"] [data-testid="comic-page"]').first().getAttribute('data-page')
async function openComic(page: Page, title = 'plain') {
  await page.getByTestId('book-card').filter({ hasText: title }).click()
  await expect(page.locator('[data-testid="comic-page"] img').first()).toBeVisible()
  await page.waitForTimeout(600)
}

test('tap zones: "Either side goes forward" and "Off"', async ({ page }) => {
  await page.goto('/')
  await page.getByTestId('import-input').setInputFiles(['tests/fixtures/plain.cbz'])
  await expect(page.getByTestId('book-card')).toHaveCount(1)
  const r = await reading(page)
  await r.getByRole('radiogroup', { name: 'Tap to turn' }).getByRole('radio', { name: 'Either side goes forward' }).click()
  await done(page)
  await openComic(page)
  const vp = page.viewportSize()!
  await page.mouse.click(vp.width * 0.1, vp.height / 2); await page.waitForTimeout(500)
  expect(await pageNo(page)).not.toBe('0') // the left side went forward
  await page.keyboard.press('Escape')

  const r2 = await reading(page)
  await r2.getByRole('radiogroup', { name: 'Tap to turn' }).getByRole('radio', { name: 'Off' }).click()
  await done(page)
  await openComic(page)
  const at = await pageNo(page)
  await page.mouse.click(vp.width * 0.9, vp.height / 2); await page.waitForTimeout(500)
  expect(await pageNo(page)).toBe(at) // taps don't turn
})

test('brightness dimmer and the page line while reading', async ({ page }) => {
  await page.goto('/')
  await page.getByTestId('import-input').setInputFiles(['tests/fixtures/plain.cbz'])
  await expect(page.getByTestId('book-card')).toHaveCount(1)
  const r = await reading(page)
  await r.getByRole('slider', { name: 'Dim the page' }).fill('0.4')
  await r.getByRole('radiogroup', { name: 'While reading show' }).getByRole('radio', { name: 'Page number' }).click()
  await done(page)
  await openComic(page)
  expect(Number(await page.getByTestId('dimmer').evaluate((el) => getComputedStyle(el).opacity))).toBeCloseTo(0.4, 1)
  await page.waitForTimeout(3600) // controls hide themselves
  await expect(page.getByTestId('reading-info')).toBeVisible()
  await expect(page.getByTestId('reading-info')).toContainText('/')
  await page.screenshot({ path: `test-results/shots/reading-info-${test.info().project.name}.png` })
})

test('default reading direction per type: manga left-to-right', async ({ page }) => {
  await page.goto('/')
  await page.getByTestId('import-input').setInputFiles(['tests/fixtures/manga.cbz'])
  await expect(page.getByTestId('book-card')).toHaveCount(1)
  await page.getByTestId('book-card').click()
  await expect(page.getByTestId('reader')).toHaveAttribute('data-mode', 'paged-rtl')
  await page.keyboard.press('Escape')
  const r = await reading(page)
  await r.getByRole('radiogroup', { name: 'Manga reads' }).getByRole('radio', { name: 'Left to right' }).click()
  await done(page)
  await page.getByTestId('book-card').click()
  await expect(page.getByTestId('reader')).toHaveAttribute('data-mode', 'paged-ltr')
})

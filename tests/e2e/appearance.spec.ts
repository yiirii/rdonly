import { test, expect, type Page } from '@playwright/test'

const css = (page: Page, sel: string, prop: string) => page.locator(sel).first().evaluate((el, p) => getComputedStyle(el).getPropertyValue(p), prop)
async function openAppearance(page: Page) {
  await page.getByTestId('settings-button').click()
  const g = page.getByRole('group', { name: 'Appearance' })
  await g.scrollIntoViewIfNeeded()
  return g
}

test('theme, accent, corners and title font change the whole app and stay after a reload', async ({ page }) => {
  await page.goto('/')
  await page.getByTestId('import-input').setInputFiles(['tests/fixtures/plain.cbz', 'tests/fixtures/manga.cbz'])
  await expect(page.getByTestId('book-card')).toHaveCount(2)
  const look = await openAppearance(page)
  await look.getByRole('radiogroup', { name: 'App theme' }).getByRole('radio', { name: 'Light' }).click()
  await expect.poll(() => css(page, 'body', 'background-color')).toBe('rgb(243, 242, 239)')
  await look.getByRole('radiogroup', { name: 'Accent colour' }).getByRole('radio', { name: 'Green' }).click()
  await look.getByRole('radiogroup', { name: 'Corners' }).getByRole('radio', { name: 'Round' }).click()
  await look.getByRole('radiogroup', { name: 'Title font' }).getByRole('radio', { name: 'Vollkorn' }).click()
  await page.waitForTimeout(400)
  await page.screenshot({ path: `test-results/shots/appearance-light-${test.info().project.name}.png` })
  await page.getByRole('button', { name: 'Done' }).click()
  await expect.poll(() => css(page, '[data-testid="import-button"]', 'background-color')).toBe('rgb(152, 195, 121)')
  expect(await css(page, '.topbar h1', 'font-family')).toContain('Vollkorn')
  await page.screenshot({ path: `test-results/shots/library-light-${test.info().project.name}.png` })

  await page.reload()
  await expect(page.getByTestId('book-card')).toHaveCount(2)
  expect(await css(page, 'body', 'background-color')).toBe('rgb(243, 242, 239)')
  expect(await css(page, '[data-testid="import-button"]', 'background-color')).toBe('rgb(152, 195, 121)')
})

test('pick a colour for each type: a swatch or your own', async ({ page }) => {
  await page.goto('/')
  await page.getByTestId('import-input').setInputFiles(['tests/fixtures/plain.cbz', 'tests/fixtures/manga.cbz'])
  await expect(page.getByTestId('book-card')).toHaveCount(2)
  const look = await openAppearance(page)
  await look.getByRole('button', { name: /Manga colour/ }).click()
  await look.getByRole('radiogroup', { name: 'Manga colour' }).getByRole('radio', { name: '#9d8ff0' }).click()
  await look.getByRole('button', { name: /Comic colour/ }).click()
  await look.getByLabel('Custom Comic colour').fill('#123456')
  await page.waitForTimeout(300)
  await page.screenshot({ path: `test-results/shots/type-colours-${test.info().project.name}.png` })
  await page.getByRole('button', { name: 'Done' }).click()
  const dot = (name: string) => page.getByRole('checkbox', { name }).locator('.chip-dot').evaluate((el) => getComputedStyle(el).backgroundColor)
  expect(await dot('Manga')).toBe('rgb(157, 143, 240)')
  expect(await dot('Comic')).toBe('rgb(18, 52, 86)')
  await page.reload()
  expect(await dot('Manga')).toBe('rgb(157, 143, 240)')
  // and reset brings the original back
  const look2 = await openAppearance(page)
  await look2.getByRole('button', { name: 'Reset type colours' }).click()
  await page.getByRole('button', { name: 'Done' }).click()
  expect(await dot('Manga')).toBe('rgb(224, 108, 117)')
})

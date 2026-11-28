import { test, expect, type Page } from '@playwright/test'
import { readFileSync } from 'node:fs'

const isPhone = () => test.info().project.name === 'iphone'
const file = (fixture: string, name: string) => ({ name, mimeType: 'application/vnd.comicbook+zip', buffer: readFileSync(`tests/fixtures/${fixture}`) })
async function menuOn(page: Page, el: ReturnType<Page['getByTestId']>) {
  await el.scrollIntoViewIfNeeded()
  if (!isPhone()) return el.click({ button: 'right' })
  const b = (await el.boundingBox())!
  await page.mouse.move(b.x + b.width / 2, b.y + b.height * 0.5); await page.mouse.down(); await page.waitForTimeout(650); await page.mouse.up()
}

test('after an import, books that look like one series are suggested; Group makes a folder', async ({ page }) => {
  await page.goto('/')
  // Two different comics, named the way scans often are: slightly different conventions for the same series.
  await page.getByTestId('import-input').setInputFiles([file('zip64.cbz', 'Test Manga Vol. 3.cbz'), file('plain.cbz', 'test manga v01 [scan].cbz'), file('long.epub', 'long.epub')])
  const card = page.getByRole('dialog', { name: 'Group into a series?' })
  await expect(card).toBeVisible()
  await expect(card).toContainText('2 books')
  await expect(card.getByLabel('Series name')).toHaveValue('Test Manga')
  await page.waitForTimeout(500)
  await page.screenshot({ path: `test-results/shots/series-suggest-${test.info().project.name}.png` })
  // It asks what kind of series this is, starting from what the books already are.
  const kind = card.getByRole('radiogroup', { name: 'Type' })
  await expect(kind.getByRole('radio', { name: 'Comic' })).toHaveAttribute('aria-checked', 'true')
  await kind.getByRole('radio', { name: 'Manhwa / Webtoon' }).click()
  await card.getByRole('button', { name: 'Group' }).click()
  await expect(page.getByTestId('series-card')).toContainText('Test Manga')
  await expect(page.getByTestId('series-card')).toContainText('Webtoon')
  await expect(page.getByTestId('series-card')).toContainText('2')
  await page.getByTestId('series-card').click()
  const vols = await page.getByTestId('book-card').evaluateAll((els) => els.map((e) => e.getAttribute('aria-label')))
  expect(vols).toEqual(['Open test manga v01 [scan]', 'Open Test Manga Vol 3']) // by volume number
})

test('"Not now" doesn\'t ask again for the same books', async ({ page }) => {
  await page.goto('/')
  await page.getByTestId('import-input').setInputFiles([file('zip64.cbz', 'Test Manga Vol. 3.cbz'), file('plain.cbz', 'Test Manga v1.cbz')])
  await page.getByRole('dialog', { name: 'Group into a series?' }).getByRole('button', { name: 'Not now' }).click()
  await expect(page.getByRole('dialog', { name: 'Group into a series?' })).toHaveCount(0)
  await page.getByTestId('import-input').setInputFiles(['tests/fixtures/long.epub'])
  await page.waitForTimeout(800)
  await expect(page.getByRole('dialog', { name: 'Group into a series?' })).toHaveCount(0)
  await expect(page.getByTestId('series-card')).toHaveCount(0)
})

test('a series folder has its own menu: rename, add to collection, ungroup, delete', async ({ page }) => {
  await page.goto('/')
  await page.getByTestId('import-input').setInputFiles([file('zip64.cbz', 'Test Manga Vol. 3.cbz'), file('plain.cbz', 'Test Manga v1.cbz'), file('long.epub', 'long.epub')])
  await page.getByRole('dialog', { name: 'Group into a series?' }).getByRole('button', { name: 'Group' }).click()
  const folder = page.getByTestId('series-card')
  await menuOn(page, folder)
  const sheet = page.getByRole('dialog', { name: /Test Manga/ })
  await expect(sheet).toContainText('2 books')
  await page.screenshot({ path: `test-results/shots/series-menu-${test.info().project.name}.png` })
  await sheet.getByRole('button', { name: 'Rename series' }).click()
  await page.getByLabel('Series name').fill('Heroes')
  await page.getByRole('button', { name: 'Save' }).click()
  await expect(page.getByRole('button', { name: /Open series Heroes/ })).toBeVisible()
  await expect(folder).toHaveCount(1) // the old folder finishes leaving

  await page.getByRole('button', { name: 'New collection' }).click()
  await page.getByLabel('Name', { exact: true }).fill('Shelf'); await page.getByRole('button', { name: 'Create' }).click()
  await menuOn(page, folder)
  await page.getByRole('button', { name: 'Add to collection…' }).click()
  await page.getByRole('checkbox', { name: 'Shelf' }).check()
  await page.getByRole('button', { name: 'Done' }).click()
  await expect(page.getByRole('tab', { name: /Shelf/ })).toContainText('2')

  await menuOn(page, folder)
  await page.getByRole('button', { name: /Change type/ }).click()
  await page.getByRole('radio', { name: 'Manga' }).click()
  await expect(folder).toContainText('Manga')

  await menuOn(page, folder)
  await page.getByRole('button', { name: 'Ungroup' }).click()
  await expect(page.getByTestId('series-card')).toHaveCount(0)
  await expect(page.getByTestId('book-card')).toHaveCount(3)
})

test('delete a whole series from its menu (asks first)', async ({ page }) => {
  await page.goto('/')
  await page.getByTestId('import-input').setInputFiles([file('zip64.cbz', 'Test Manga Vol. 3.cbz'), file('plain.cbz', 'Test Manga v1.cbz'), file('long.epub', 'long.epub')])
  await page.getByRole('dialog', { name: 'Group into a series?' }).getByRole('button', { name: 'Group' }).click()
  await menuOn(page, page.getByTestId('series-card'))
  await page.getByRole('button', { name: 'Delete series' }).click()
  await page.getByRole('button', { name: 'Delete 2 books' }).click()
  await expect(page.getByTestId('series-card')).toHaveCount(0)
  await expect(page.getByTestId('book-card')).toHaveCount(1)
})

test('a hidden collection keeps its books out of the library until you open it', async ({ page }) => {
  await page.goto('/')
  await page.getByTestId('import-input').setInputFiles(['tests/fixtures/plain.cbz', 'tests/fixtures/long.epub', 'tests/fixtures/doc.pdf'])
  await expect(page.getByTestId('book-card')).toHaveCount(3)
  await page.getByRole('button', { name: 'New collection' }).click()
  await page.getByLabel('Name').fill('Private'); await page.getByRole('button', { name: 'Create' }).click()
  await menuOn(page, page.getByTestId('book-card').filter({ hasText: 'plain' }))
  await page.getByRole('button', { name: 'Add to collection…' }).click()
  await page.getByRole('checkbox', { name: 'Private' }).check()
  await page.getByRole('button', { name: 'Done' }).click()

  const tab = page.getByRole('tab', { name: /Private/ })
  if (isPhone()) { await tab.locator('xpath=..').dispatchEvent('pointerdown', { pointerType: 'touch', isPrimary: true, button: 0 }); await page.waitForTimeout(700); await tab.locator('xpath=..').dispatchEvent('pointerup', { pointerType: 'touch', isPrimary: true, button: 0 }) }
  else await tab.click({ button: 'right' })
  await page.getByRole('switch', { name: 'Hide these books everywhere else' }).click()
  await page.getByRole('button', { name: 'Save' }).click()

  await expect(page.getByTestId('book-card')).toHaveCount(2)
  await expect(page.getByRole('tab', { name: /^All/ })).toContainText('2')
  await page.getByRole('searchbox').fill('plain')
  await expect(page.getByTestId('book-card')).toHaveCount(0)
  await page.getByRole('searchbox').fill('')
  await tab.click()
  await expect(page.getByTestId('book-card')).toHaveCount(1)
  await expect(page.getByTestId('book-card')).toContainText('plain')
  await page.screenshot({ path: `test-results/shots/hidden-collection-${test.info().project.name}.png` })
})

test('the settings gear doesn\'t spin or wobble', async ({ page }) => {
  await page.goto('/')
  await page.getByTestId('import-input').setInputFiles(['tests/fixtures/plain.cbz'])
  const gear = page.getByTestId('settings-button').locator('svg')
  await page.getByTestId('settings-button').hover()
  await page.waitForTimeout(400)
  expect(await gear.evaluate((el) => getComputedStyle(el).transform)).toMatch(/^(none|matrix\(1, 0, 0, 1, 0, 0\))$/)
})

test('hovering a book lifts its cover a little on the laptop; nothing on the phone', async ({ page }) => {
  await page.goto('/')
  await page.getByTestId('import-input').setInputFiles(['tests/fixtures/plain.cbz'])
  const card = page.getByTestId('book-card')
  await expect(card).toHaveCount(1); await page.waitForTimeout(800)
  await card.hover(); await page.waitForTimeout(400)
  const lift = await card.locator('.book-cover').evaluate((el) => { const t = getComputedStyle(el).transform; return t === 'none' ? 0 : new DOMMatrix(t).f })
  if (isPhone()) expect(lift).toBe(0)
  else expect(lift).toBeLessThan(-2) // lifted
  await page.mouse.move(5, 5); await page.waitForTimeout(400)
  expect(await card.locator('.book-cover').evaluate((el) => getComputedStyle(el).transform)).toMatch(/^(none|matrix\(1, 0, 0, 1, 0, 0\))$/)
})

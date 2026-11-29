import { test, expect, type Page } from '@playwright/test'

const current = (page: Page) => page.locator('[data-testid="comic-spread"][data-current="true"] [data-testid="comic-page"]').first().getAttribute('data-page')
async function showBars(page: Page) {
  if (await page.getByTestId('bookmark-toggle').isVisible()) return
  const vp = page.viewportSize()!; await page.mouse.click(vp.width / 2, vp.height / 2)
  await expect(page.getByTestId('bookmark-toggle')).toBeVisible()
}

test('mark pages in a comic, see them listed, jump back, remove one', async ({ page }) => {
  await page.goto('/')
  await page.getByTestId('import-input').setInputFiles(['tests/fixtures/long.cbz']) // 10 pages
  await page.getByTestId('book-card').click()
  await expect(page.locator('[data-testid="comic-page"] img').first()).toBeVisible()
  await page.keyboard.press('ArrowRight'); await page.waitForTimeout(400)
  await showBars(page)
  const mark = page.getByTestId('bookmark-toggle')
  await expect(mark).toHaveAttribute('aria-pressed', 'false')
  await mark.click()
  await expect(mark).toHaveAttribute('aria-pressed', 'true')
  await expect(mark).toHaveAccessibleName('Remove bookmark')
  const marked = await current(page)

  await page.keyboard.press('ArrowRight'); await page.waitForTimeout(400)
  await page.keyboard.press('ArrowRight'); await page.waitForTimeout(400)
  await showBars(page)
  await expect(page.getByTestId('bookmark-toggle')).toHaveAttribute('aria-pressed', 'false') // a different page
  await page.keyboard.press('b') // keyboard: B marks the page too
  await expect(page.getByTestId('bookmark-toggle')).toHaveAttribute('aria-pressed', 'true')

  await page.getByRole('button', { name: 'Bookmarks' }).click()
  const list = page.getByRole('dialog', { name: 'Bookmarks' })
  await expect(list.getByRole('listitem')).toHaveCount(2)
  await page.screenshot({ path: `test-results/shots/bookmarks-${test.info().project.name}.png` })
  await list.getByRole('button', { name: /^Go to/ }).first().click()
  await expect.poll(() => current(page)).toBe(marked)

  await showBars(page)
  await page.getByRole('button', { name: 'Bookmarks' }).click()
  await page.getByRole('dialog', { name: 'Bookmarks' }).getByRole('button', { name: /^Delete bookmark/ }).first().click()
  await expect(page.getByRole('dialog', { name: 'Bookmarks' }).getByRole('listitem')).toHaveCount(1)
  await page.getByRole('dialog', { name: 'Bookmarks' }).getByRole('button', { name: 'Done' }).click()

  // still there after leaving and coming back
  await page.getByTestId('reader-back').click()
  await page.getByTestId('book-card').click()
  await expect(page.locator('[data-testid="comic-page"] img').first()).toBeVisible()
  await showBars(page)
  await page.getByRole('button', { name: 'Bookmarks' }).click()
  await expect(page.getByRole('dialog', { name: 'Bookmarks' }).getByRole('listitem')).toHaveCount(1)
})

test('bookmarks in a novel jump back to the marked page', async ({ page }) => {
  await page.goto('/')
  await page.getByTestId('import-input').setInputFiles(['tests/fixtures/long.epub'])
  await page.getByTestId('book-card').click()
  const novel = page.locator('[data-testid="novel"][data-cfi]')
  await novel.waitFor({ timeout: 15000 })
  for (let i = 0; i < 3; i++) { await page.keyboard.press('ArrowRight'); await page.waitForTimeout(450) }
  const at = await novel.getAttribute('data-cfi')
  await showBars(page)
  await page.getByTestId('bookmark-toggle').click()
  for (let i = 0; i < 3; i++) { await page.keyboard.press('ArrowRight'); await page.waitForTimeout(450) }
  await expect(novel).not.toHaveAttribute('data-cfi', at!)
  await showBars(page)
  await page.getByRole('button', { name: 'Bookmarks' }).click()
  await page.getByRole('dialog', { name: 'Bookmarks' }).getByRole('button', { name: /^Go to/ }).click()
  await expect(page.locator('[data-testid="novel"][data-cfi]')).toHaveAttribute('data-cfi', at!, { timeout: 15000 })
})

test('empty list says how to add one', async ({ page }) => {
  await page.goto('/')
  await page.getByTestId('import-input').setInputFiles(['tests/fixtures/plain.cbz'])
  await page.getByTestId('book-card').click()
  await expect(page.locator('[data-testid="comic-page"] img').first()).toBeVisible()
  await showBars(page)
  await page.getByRole('button', { name: 'Bookmarks' }).click()
  await expect(page.getByRole('dialog', { name: 'Bookmarks' })).toContainText('No bookmarks yet')
})

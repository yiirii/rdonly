import { test, expect, _electron as electron } from '@playwright/test'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

test('desktop app imports a book and still has it after relaunch', async () => {
  const userData = mkdtempSync(join(tmpdir(), 'rdonly-e2e-'))
  const launch = () => electron.launch({ args: ['.', `--user-data-dir=${userData}`, '--no-sandbox'], env: { ...process.env, RDONLY_TEST: '1' } })

  let app = await launch()
  let win = await app.firstWindow()
  await expect(win.getByTestId('empty-state')).toBeVisible()
  expect(await win.evaluate(() => (window as any).rdonly?.platform)).toBe('electron')
  await win.getByTestId('import-input').setInputFiles(['tests/fixtures/novel.epub'])
  await expect(win.getByTestId('book-card')).toHaveCount(1)
  await win.screenshot({ path: 'test-results/shots/electron-library.png' })
  await app.close()

  app = await launch()
  win = await app.firstWindow()
  await expect(win.getByTestId('book-card')).toHaveCount(1)
  await win.getByTestId('settings-button').click()
  await expect(win.getByTestId('storage-persist-status')).toContainText('saved on this computer')
  await app.close()
})

test('closing the desktop window straight after turning pages keeps your place', async () => {
  const userData = mkdtempSync(join(tmpdir(), 'rdonly-e2e-'))
  const launch = () => electron.launch({ args: ['.', `--user-data-dir=${userData}`, '--no-sandbox'] })
  let app = await launch()
  let win = await app.firstWindow()
  await win.getByTestId('import-input').setInputFiles(['tests/fixtures/plain.cbz'])
  await win.getByTestId('book-card').click()
  await expect(win.locator('[data-testid="comic-page"] img').first()).toBeVisible()
  await win.waitForTimeout(500)
  await win.keyboard.press('ArrowRight'); await win.waitForTimeout(150)
  await win.keyboard.press('ArrowRight'); await win.waitForTimeout(150)
  const at = await win.locator('[data-testid="comic-spread"][data-current="true"] [data-testid="comic-page"]').first().getAttribute('data-page')
  expect(at).not.toBe('0')
  const closed = app.waitForEvent('close')
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].close()) // same as the window's close button
  await closed
  app = await launch()
  win = await app.firstWindow()
  await win.getByTestId('book-card').click()
  await expect(win.locator('[data-testid="comic-page"] img').first()).toBeVisible()
  await expect.poll(() => win.locator('[data-testid="comic-spread"][data-current="true"] [data-testid="comic-page"]').first().getAttribute('data-page')).toBe(at)
  await app.close()
})

test('send to phone: a QR code and a Wi-Fi page the phone can download books from; Stop turns it off', async () => {
  const userData = mkdtempSync(join(tmpdir(), 'rdonly-e2e-'))
  const app = await electron.launch({ args: ['.', `--user-data-dir=${userData}`, '--no-sandbox'] })
  const win = await app.firstWindow()
  await win.getByTestId('import-input').setInputFiles(['tests/fixtures/novel.epub', 'tests/fixtures/plain.cbz'])
  await expect(win.getByTestId('book-card')).toHaveCount(2)
  // the file listing works on the desktop too (used to spot books that aren't on this device)
  expect((await win.evaluate(() => (window as any).rdonly.files.ids())).length).toBe(2)

  await win.getByTestId('settings-button').click()
  const send = win.getByRole('group', { name: 'Send books to your phone' })
  await send.getByRole('button', { name: 'Start' }).click()
  await expect(send.getByTestId('send-qr').locator('svg')).toBeVisible()
  const url = (await send.getByTestId('send-url').textContent())!.trim()
  expect(url).toMatch(/^http:\/\/[\d.]+:\d+\/[\w-]+\/$/)
  await win.screenshot({ path: 'test-results/shots/send-to-phone.png' })

  const local = url.replace(/^http:\/\/[\d.]+/, 'http://127.0.0.1')
  const html = await (await fetch(local)).text()
  expect(html).toContain('Test Novel')
  const id = /href="book\/([0-9a-f]{64})"/.exec(html)![1]
  const file = await fetch(`${local}book/${id}`)
  expect(file.status).toBe(200)
  expect((await file.arrayBuffer()).byteLength).toBeGreaterThan(100)

  await send.getByRole('button', { name: 'Stop' }).click()
  await expect(send.getByRole('button', { name: 'Start' })).toBeVisible()
  await expect(fetch(local)).rejects.toThrow()
  await app.close()
})

import { test, expect } from '@playwright/test'
import { readdirSync } from 'node:fs'
// Import speed on a realistic batch: 12 manga volumes, ~34 MB each (160 JPEG pages). Run with BENCH_DIR set.
const dir = process.env.BENCH_DIR
test('import 12 manga volumes', async ({ page }) => {
  test.skip(!dir, 'set BENCH_DIR to a folder of .cbz files')
  test.setTimeout(600_000)
  const files = readdirSync(dir!).filter((f) => f.endsWith('.cbz')).sort().map((f) => `${dir}/${f}`)
  await page.goto('/#debug'); await page.waitForFunction(() => (window as any).__rdonly)
  const t0 = Date.now()
  await page.getByTestId('import-input').setInputFiles(files)
  await expect(page.getByTestId('book-card').or(page.getByTestId('series-card')).first()).toBeVisible({ timeout: 600_000 })
  await expect.poll(() => page.evaluate(() => (window as any).__rdonly.library().getState().all.length), { timeout: 600_000 }).toBe(files.length)
  const total = Date.now() - t0
  const steps = await page.evaluate(() => (window as any).__rdonly.importTimings)
  console.log('IMPORT', JSON.stringify({ files: files.length, totalMs: total, perBookMs: Math.round(total / files.length), steps: Object.fromEntries(Object.entries(steps as Record<string, number>).map(([k, v]) => [k, Math.round(v)])) }))
})

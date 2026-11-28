import { test, expect, _electron as electron } from '@playwright/test'
import { mkdtempSync, readdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
const dir = process.env.BENCH_DIR
test('desktop: import 12 manga volumes', async () => {
  test.skip(!dir, 'set BENCH_DIR')
  test.setTimeout(600_000)
  const files = readdirSync(dir!).filter((f) => f.endsWith('.cbz')).sort().map((f) => `${dir}/${f}`)
  const app = await electron.launch({ args: ['.', `--user-data-dir=${mkdtempSync(join(tmpdir(), 'rdonly-bench-'))}`, '--no-sandbox'] })
  const win = await app.firstWindow()
  await expect(win.getByTestId('empty-state')).toBeVisible()
  const existing = Number(process.env.BENCH_EXISTING ?? 0) // a library that already has this many books (with covers)
  const s0 = Date.now()
  if (existing) await win.evaluate(async (n) => {
    const r = (window as any).rdonly.records; const cover = 'data:image/webp;base64,' + 'A'.repeat(40_000)
    for (let i = 0; i < n; i++) await r.put('books', { id: `b${String(i).padStart(63, '0')}`, updatedAt: 1, title: `Old ${i}`, format: 'epub', tag: 'novel', fileName: 'x.epub', fileSize: 1, addedAt: i, coverThumb: cover })
  }, existing)
  const seedMs = Date.now() - s0
  const t0 = Date.now()
  await win.getByTestId('import-input').setInputFiles(files)
  await expect.poll(() => win.evaluate(async () => (await (window as any).rdonly.records.list('books')).length), { timeout: 600_000, intervals: [250] }).toBe(files.length + existing)
  const total = Date.now() - t0
  const steps = await win.evaluate(() => (globalThis as any).__rdonlyImportTimings)
  console.log('EIMPORT', JSON.stringify({ existing, seedMs, files: files.length, totalMs: total, perBookMs: Math.round(total / files.length), steps: Object.fromEntries(Object.entries(steps as Record<string, number>).map(([k, v]) => [k, Math.round(v)])) }))
  await app.close()
})

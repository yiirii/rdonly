// @vitest-environment node
import { describe, it, expect, beforeEach } from 'vitest'
import { mkdtempSync, writeFileSync, readdirSync, existsSync, mkdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createDiskStorage } from '../../electron/storage'

let dir: string
beforeEach(() => { dir = mkdtempSync(join(tmpdir(), 'rdonly-')) })

describe('disk record store', () => {
  it('saving stays quick however big the library is (only the change is written)', async () => {
    const s = createDiskStorage(dir); const cover = 'x'.repeat(40_000)
    const t = Date.now()
    for (let i = 0; i < 400; i++) await s.records.put('books', { id: `b${i}`, updatedAt: 1, coverThumb: cover } as never)
    expect(Date.now() - t).toBeLessThan(4000) // rewriting the whole list each time took minutes
    const again = createDiskStorage(dir)
    expect(await again.records.list('books')).toHaveLength(400)
  })
  it('the latest change wins after a restart, deletes included, across a compaction', async () => {
    const s = createDiskStorage(dir)
    for (let i = 0; i < 250; i++) await s.records.put('progress', { id: 'p', updatedAt: i } as never)
    await s.records.put('books', { id: 'gone', updatedAt: 1 }); await s.records.remove('books', 'gone')
    const again = createDiskStorage(dir)
    expect((await again.records.get('progress', 'p'))?.updatedAt).toBe(249)
    expect((await again.records.get('books', 'gone'))?.deleted).toBe(true)
  })
  it('a half-written last change (power cut) is ignored; everything before it is kept', async () => {
    const s = createDiskStorage(dir)
    await s.records.put('books', { id: 'a', updatedAt: 1 }); await s.records.put('books', { id: 'b', updatedAt: 2 })
    const { appendFileSync } = await import('node:fs')
    appendFileSync(join(dir, 'records', 'books.log'), '{"id":"c","upda')
    const again = createDiskStorage(dir)
    expect((await again.records.list('books')).map((r) => r.id).sort()).toEqual(['a', 'b'])
    await again.records.put('books', { id: 'd', updatedAt: 3 }) // and keeps working after it
    expect((await createDiskStorage(dir).records.list('books')).map((r) => r.id).sort()).toEqual(['a', 'b', 'd'])
  })
  it('round-trips and survives a fresh instance', async () => {
    await createDiskStorage(dir).records.put('books', { id: 'a', updatedAt: 1 })
    expect(await createDiskStorage(dir).records.get('books', 'a')).toEqual({ id: 'a', updatedAt: 1 })
  })
  it('tombstones on remove and hides them from list', async () => {
    const s = createDiskStorage(dir)
    await s.records.put('books', { id: 'a', updatedAt: 1 })
    await s.records.put('books', { id: 'b', updatedAt: 1 })
    await s.records.remove('books', 'a')
    expect((await s.records.list('books')).map((r) => r.id)).toEqual(['b'])
    expect((await s.records.get('books', 'a'))?.deleted).toBe(true)
  })
  it('ignores a stray temp file from an interrupted write', async () => {
    const s = createDiskStorage(dir)
    await s.records.put('books', { id: 'a', updatedAt: 1 })
    writeFileSync(join(dir, 'records', 'books.json.tmp'), '{"half":')
    expect(await createDiskStorage(dir).records.get('books', 'a')).toEqual({ id: 'a', updatedAt: 1 })
  })
  it('leaves no temp files behind', async () => {
    const s = createDiskStorage(dir)
    for (let i = 0; i < 260; i++) await s.records.put('books', { id: `r${i}`, updatedAt: 1 }) // past a compaction
    expect(readdirSync(join(dir, 'records')).filter((f) => f.endsWith('.tmp'))).toEqual([])
  })
  it('rejects collection names that could escape the folder', async () => {
    await expect(createDiskStorage(dir).records.put('../evil', { id: 'a', updatedAt: 1 })).rejects.toThrow()
  })
})

describe('disk file store', () => {
  it('stores books as books/{id}.{ext}', async () => {
    const s = createDiskStorage(dir)
    await s.files.put('abc', 'epub', new Uint8Array([1, 2]))
    expect(existsSync(join(dir, 'books', 'abc.epub'))).toBe(true)
    expect(Array.from((await s.files.get('abc'))!)).toEqual([1, 2])
    expect(await s.files.has('abc')).toBe(true)
    expect((await s.files.usage()).usedBytes).toBe(2)
    await s.files.remove('abc')
    expect(await s.files.has('abc')).toBe(false)
  })
  it('rejects ids that are not plain hashes', async () => {
    await expect(createDiskStorage(dir).files.put('../x', 'epub', new Uint8Array())).rejects.toThrow()
  })
})

describe('disk storage failure handling', () => {
  it('a failed record save leaves no record behind', async () => {
    const s = createDiskStorage(dir)
    await s.records.put('books', { id: 'a', updatedAt: 1 })
    rmSync(join(dir, 'records', 'books.log')); mkdirSync(join(dir, 'records', 'books.log')) // makes the next write fail
    await expect(s.records.put('books', { id: 'b', updatedAt: 1 })).rejects.toThrow()
    expect(await s.records.get('books', 'b')).toBeUndefined()
    expect((await s.records.list('books')).map((r) => r.id)).toEqual(['a'])
  })
  it('a leftover partial file does not count as the book', async () => {
    const s = createDiskStorage(dir)
    mkdirSync(join(dir, 'books'), { recursive: true })
    writeFileSync(join(dir, 'books', 'abc.cbz.tmp'), 'half')
    expect(await s.files.has('abc')).toBe(false)
    expect(await s.files.get('abc')).toBeUndefined()
  })
  it('a failed book write cleans up its partial file', async () => {
    const s = createDiskStorage(dir)
    mkdirSync(join(dir, 'books', 'abc.cbz'), { recursive: true }) // rename onto a directory fails
    await expect(s.files.put('abc', 'cbz', new Uint8Array([1]))).rejects.toThrow()
    expect(existsSync(join(dir, 'books', 'abc.cbz.tmp'))).toBe(false)
  })
})

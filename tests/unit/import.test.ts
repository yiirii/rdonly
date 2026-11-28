import { describe, it, expect, beforeEach } from 'vitest'
import { importFiles } from '../../src/library/importBooks'
import type { BookRecord } from '../../src/library/types'
import { fixture } from './fixtures'
import { memFiles, memRecords } from './fakes'

let records: ReturnType<typeof memRecords>, files: ReturnType<typeof memFiles>
const deps = () => ({ records, files, now: () => 1000, thumb: async () => 'data:image/webp;base64,AA' })
const f = (fixtureName: string, name = fixtureName) => ({ name, read: async () => fixture(fixtureName) })

beforeEach(() => { records = memRecords(); files = memFiles() })

describe('importFiles', () => {
  it('adds a new book with its metadata', async () => {
    const [r] = await importFiles([f('novel.epub')], deps())
    expect(r.status).toBe('added')
    const b = (await records.get<BookRecord>('books', r.bookId!))!
    expect(b).toMatchObject({ title: 'Test Novel', author: 'A. Writer', series: 'Test Saga', volume: 2, format: 'epub', tag: 'novel',
      fileName: 'novel.epub', fileSize: fixture('novel.epub').length, addedAt: 1000, updatedAt: 1000, coverThumb: 'data:image/webp;base64,AA' })
    expect(b.id).toMatch(/^[0-9a-f]{64}$/)
    expect(await files.has(b.id)).toBe(true)
  })

  it('reports the same file under a new name as a duplicate, keeping one book', async () => {
    await importFiles([f('novel.epub')], deps())
    const [r] = await importFiles([f('novel.epub', 'renamed copy.epub')], deps())
    expect(r.status).toBe('duplicate')
    expect(await records.list('books')).toHaveLength(1)
  })

  it('relinks a book whose file went missing', async () => {
    const [a] = await importFiles([f('manga.cbz')], deps())
    await files.remove(a.bookId!)
    const [r] = await importFiles([f('manga.cbz')], deps())
    expect(r.status).toBe('relinked')
    expect(await files.has(a.bookId!)).toBe(true)
  })

  it('re-adds a deleted book', async () => {
    const [a] = await importFiles([f('novel.epub')], deps())
    await records.remove('books', a.bookId!)
    await files.remove(a.bookId!)
    const [r] = await importFiles([f('novel.epub')], { ...deps(), now: () => 5000 })
    expect(r.status).toBe('added')
    const b = (await records.get<BookRecord>('books', a.bookId!))!
    expect(b.deleted).toBeUndefined()
    expect(b.updatedAt).toBe(5000)
  })

  it('keeps going past bad files in a batch', async () => {
    const res = await importFiles([f('novel.epub'), f('book.mobi'), f('broken.cbz'), f('empty.epub'), f('manga.cbz')], deps())
    expect(res.map((r) => r.status)).toEqual(['added', 'unsupported', 'error', 'unsupported', 'added'])
    expect(await records.list('books')).toHaveLength(2)
  })

  it('rolls back the file when the record cannot be saved', async () => {
    records.failPut = true
    const [r] = await importFiles([f('novel.epub')], deps())
    expect(r.status).toBe('error')
    expect(r.message).toMatch(/storage/i)
    expect((await files.usage()).usedBytes).toBe(0)
  })

  it('reports a full disk when the file cannot be saved', async () => {
    files.failPut = true
    const [r] = await importFiles([f('novel.epub')], deps())
    expect(r.status).toBe('error')
    expect(await records.list('books')).toHaveLength(0)
  })

  it('falls back to a cleaned filename when the book has no title', async () => {
    const [r] = await importFiles([f('bare.epub', 'My_Book.epub')], deps())
    expect((await records.get<BookRecord>('books', r.bookId!))!.title).toBe('My Book')
  })

  it('still imports when the cover thumbnail fails', async () => {
    const [r] = await importFiles([f('novel.epub')], { ...deps(), thumb: async () => { throw new Error('canvas') } })
    expect(r.status).toBe('added')
    expect((await records.get<BookRecord>('books', r.bookId!))!.coverThumb).toBeUndefined()
  })
  it('reports a file that cannot be read and imports the rest', async () => {
    const res = await importFiles([{ name: 'cloud.epub', read: async () => { throw new Error('NotReadableError') } }, f('manga.cbz')], deps())
    expect(res.map((r) => r.status)).toEqual(['error', 'added'])
    expect(res[0].message).toMatch(/read/i)
  })

  it('reads a file only when there is room: never more than two books in memory', async () => {
    const order: string[] = []
    const item = (n: string) => ({ name: n, read: async () => { order.push(`read ${n}`); return fixture(n) } })
    const recs = memRecords()
    const origPut = recs.put
    recs.put = async (c, r) => { if (c === 'books') order.push(`saved ${(r as { fileName?: string }).fileName}`); return origPut(c, r) }
    await importFiles([item('novel.epub'), item('manga.cbz'), item('plain.cbz')], { ...deps(), records: recs })
    const third = order.indexOf('read plain.cbz')
    expect(third).toBeGreaterThan(Math.min(order.indexOf('saved novel.epub'), order.indexOf('saved manga.cbz')))
  })

  it('turns an unexpected storage failure into an error result', async () => {
    const recs = memRecords()
    recs.get = async () => { throw new Error('boom') }
    const [r] = await importFiles([f('novel.epub')], { ...deps(), records: recs })
    expect(r.status).toBe('error')
  })
  it('re-adding a book deleted on another device is stamped newer than the delete, even with a slow clock', async () => {
    const [a] = await importFiles([f('novel.epub')], deps())
    await records.put<BookRecord>('books', { ...(await records.get<BookRecord>('books', a.bookId!))!, deleted: true, updatedAt: 90_000 }) // tombstone from a device with a faster clock
    await files.remove(a.bookId!)
    await importFiles([f('novel.epub')], { ...deps(), now: () => 5000 })
    const b = (await records.get<BookRecord>('books', a.bookId!))!
    expect(b.deleted).toBeUndefined()
    expect(b.updatedAt).toBeGreaterThan(90_000)
  })
})

describe('importFiles: speed and progress', () => {
  const slowRead = (name: string, fx: string, log: string[], ms = 15) => ({ name, read: async () => { log.push(`start ${name}`); await new Promise((r) => setTimeout(r, ms)); log.push(`end ${name}`); return fixture(fx) } })
  it('works on two books at once, keeps the results in order, and reports each as it finishes', async () => {
    const log: string[] = [], progress: string[] = []
    let inFlight = 0, most = 0
    const files2 = { ...files, async put(...a: Parameters<typeof files.put>) { inFlight++; most = Math.max(most, inFlight); await new Promise((r) => setTimeout(r, 10)); inFlight--; return files.put(...a) } }
    const res = await importFiles([slowRead('a.epub', 'novel.epub', log), slowRead('b.cbz', 'plain.cbz', log), slowRead('c.epub', 'bare.epub', log), slowRead('d.cbz', 'manga.cbz', log)],
      { ...deps(), files: files2, onProgress: (done, total, r) => progress.push(`${done}/${total} ${r.fileName}`) })
    expect(res.map((r) => r.fileName)).toEqual(['a.epub', 'b.cbz', 'c.epub', 'd.cbz'])
    expect(res.every((r) => r.status === 'added')).toBe(true)
    expect(log.indexOf('start b.cbz')).toBeLessThan(log.indexOf('end a.epub')) // the second starts before the first is done
    expect(most).toBeLessThanOrEqual(2)
    expect(progress).toHaveLength(4); expect(progress[3]).toMatch(/^4\/4 /)
  })
  it('the same file twice in one batch is added once and reported as a duplicate', async () => {
    const res = await importFiles([f('novel.epub'), f('novel.epub', 'copy of novel.epub')], deps())
    expect(res.map((r) => r.status).sort()).toEqual(['added', 'duplicate'])
    expect(await records.list('books')).toHaveLength(1)
  })
})

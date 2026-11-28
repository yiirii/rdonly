import { describe, it, expect, beforeEach, vi } from 'vitest'
import { createLibraryStore } from '../../src/state/library'
import { fixture } from './fixtures'
import { memFiles, memRecords } from './fakes'

const file = (name: string) => new File([fixture(name) as unknown as BlobPart], name)

describe('library store', () => {
  let store: ReturnType<typeof createLibraryStore>
  let t = 0
  beforeEach(() => {
    t = 0
    store = createLibraryStore({ records: memRecords(), files: memFiles(), now: () => ++t * 1000, thumb: async () => undefined })
  })

  it('imports files and lists newest first', async () => {
    await store.getState().import([file('novel.epub'), file('manga.cbz')])
    expect(store.getState().books.map((b) => b.title)).toEqual(['Test Manga Vol. 3', 'Test Novel'])
  })
  it('sorts by title when asked', async () => {
    await store.getState().import([file('novel.epub'), file('manga.cbz')])
    store.getState().setSort('title')
    expect(store.getState().books.map((b) => b.title)).toEqual(['Test Manga Vol. 3', 'Test Novel'])
    store.getState().setSort('added')
    await store.getState().import([file('bare.epub')])
    expect(store.getState().books[0].title).toBe('bare')
    store.getState().setSort('title')
    expect(store.getState().books.map((b) => b.title)).toEqual(['bare', 'Test Manga Vol. 3', 'Test Novel'])
  })
  it('load() reads what is already stored', async () => {
    const records = memRecords(), files = memFiles()
    const a = createLibraryStore({ records, files, thumb: async () => undefined })
    await a.getState().import([file('novel.epub')])
    const b = createLibraryStore({ records, files })
    await b.getState().load()
    expect(b.getState().books).toHaveLength(1)
    expect(b.getState().loaded).toBe(true)
  })
})

describe('import summary', () => {
  it('describes results in plain sentences', async () => {
    const { summarize } = await import('../../src/state/library')
    expect(summarize([
      { fileName: 'a.epub', status: 'added' }, { fileName: 'b.cbz', status: 'added' },
      { fileName: 'c.epub', status: 'duplicate' }, { fileName: 'book.mobi', status: 'unsupported' },
    ])).toBe('Added 2 books. 1 was already in your library. Couldn’t open book.mobi.')
    expect(summarize([{ fileName: 'x.epub', status: 'relinked' }])).toBe('Restored the file for 1 book.')
    expect(summarize([{ fileName: 'a.epub', status: 'added' }])).toBe('Added 1 book.')
  })
})

describe('overlapping loads', () => {
  it('a slow older load never overwrites a newer one', async () => {
    const records = memRecords()
    let release!: () => void
    const gate = new Promise<void>((r) => { release = r })
    const list = records.list
    let first = true
    records.list = (async (c: string, o?: { includeDeleted?: boolean }) => { if (c === 'books' && first) { first = false; const out = await list(c, o); await gate; return out } return list(c, o) }) as typeof records.list
    const store = createLibraryStore({ records, files: memFiles(), thumb: async () => undefined })
    const slow = store.getState().load()          // starts first, finishes last (sees an empty library)
    await store.getState().import([file('novel.epub')])
    release(); await slow
    expect(store.getState().books).toHaveLength(1)
  })
})

describe('reorder during a drag', () => {
  it('overlapping reorders end in the last order with no duplicate places', async () => {
    const { createLibraryStore } = await import('../../src/state/library')
    const { memRecords, memFiles } = await import('./fakes')
    const s = createLibraryStore({ records: memRecords(), files: memFiles() })
    const a = await s.getState().newCollection('A'), b = await s.getState().newCollection('B'), c = await s.getState().newCollection('C')
    await Promise.all([s.getState().reorderCollections([b.id, a.id, c.id]), s.getState().reorderCollections([c.id, b.id, a.id])])
    await s.getState().load()
    expect(s.getState().collections.map((x) => x.name)).toEqual(['C', 'B', 'A'])
    expect(new Set(s.getState().collections.map((x) => x.order)).size).toBe(3)
  })
})

describe('library load', () => {
  it('works out which books are missing their file with one listing, not one lookup per book', async () => {
    const { createLibraryStore } = await import('../../src/state/library')
    const { memRecords, memFiles } = await import('./fakes')
    const records = memRecords(), files = memFiles()
    for (let i = 0; i < 30; i++) await records.put('books', { id: `b${i}`, updatedAt: 1, title: `B${i}`, format: 'epub', tag: 'novel', fileName: 'x', fileSize: 1, addedAt: i })
    await files.put('b3', 'epub', new Uint8Array([1]))
    const s = createLibraryStore({ records, files })
    files.hasCalls = 0
    await s.getState().load()
    expect(files.hasCalls).toBe(0)
    expect(s.getState().missing.size).toBe(29)
    expect(s.getState().missing.has('b3')).toBe(false)
  })
})

describe('import progress', () => {
  it('books show up while the rest of the batch is still importing, with a running count', async () => {
    const { createLibraryStore } = await import('../../src/state/library')
    const { memRecords, memFiles } = await import('./fakes')
    const files = memFiles(); let gate!: () => void; const held = new Promise<void>((r) => (gate = r))
    let puts = 0
    const slow = { ...files, async put(...a: Parameters<typeof files.put>) { if (++puts >= 3) await held; return files.put(...a) } }
    const s = createLibraryStore({ records: memRecords(), files: slow, thumb: async () => undefined })
    const mk = (fx: string, name = fx) => new File([fixture(fx) as unknown as BlobPart], name)
    const done = s.getState().import([mk('novel.epub'), mk('plain.cbz'), mk('bare.epub'), mk('manga.cbz')])
    await vi.waitFor(() => expect(s.getState().all.length).toBeGreaterThanOrEqual(2), { timeout: 3000 })
    expect(s.getState().importing).toMatchObject({ total: 4 })
    expect(s.getState().importing!.done).toBeGreaterThanOrEqual(2)
    gate(); await done
    expect(s.getState().all).toHaveLength(4)
    expect(s.getState().importing).toBeNull()
  })
})

describe('reloading the library', () => {
  it('keeps the same objects for books that didn\'t change, so their covers don\'t redraw', async () => {
    const { createLibraryStore } = await import('../../src/state/library')
    const { memRecords, memFiles } = await import('./fakes')
    const base = memRecords()
    // Like the desktop bridge: every read hands back fresh copies.
    const records = { ...base, list: async (c: string, o?: { includeDeleted?: boolean }) => (await base.list(c, o)).map((r) => ({ ...r })) } as typeof base
    for (let i = 0; i < 3; i++) await records.put('books', { id: `b${i}`, updatedAt: 1, title: `B${i}`, format: 'epub', tag: 'novel', fileName: 'x', fileSize: 1, addedAt: i } as never)
    const s = createLibraryStore({ records, files: memFiles() })
    await s.getState().load(); const first = s.getState().all
    await records.put('books', { id: 'b1', updatedAt: 2, title: 'B1 edited', format: 'epub', tag: 'novel', fileName: 'x', fileSize: 1, addedAt: 1 } as never)
    await s.getState().load(); const second = s.getState().all
    const by = (a: typeof first, id: string) => a.find((b) => b.id === id)
    expect(by(second, 'b0')).toBe(by(first, 'b0'))
    expect(by(second, 'b1')).not.toBe(by(first, 'b1'))
    expect(by(second, 'b1')!.title).toBe('B1 edited')
  })
})

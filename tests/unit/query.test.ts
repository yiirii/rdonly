import { describe, it, expect } from 'vitest'
import { bookStatus, queryLibrary, type LibraryData } from '../../src/library/query'
import type { BookRecord } from '../../src/library/types'
import type { ProgressRecord } from '../../src/state/progress'

let n = 0
const book = (title: string, o: Partial<BookRecord> = {}): BookRecord =>
  ({ id: `b${++n}`, updatedAt: 1, title, format: 'cbz', tag: 'comic', fileName: 'x', fileSize: 1, addedAt: n * 10, ...o })
const prog = (b: BookRecord, percent: number, at: number): ProgressRecord => ({ id: b.id, updatedAt: at, locator: 'page:0', percent, mode: 'paged-ltr' })

describe('bookStatus', () => {
  it('not started / reading / finished from progress', () => {
    const b = book('A')
    expect(bookStatus(b)).toBe('new')
    expect(bookStatus(b, prog(b, 0.4, 1))).toBe('reading')
    expect(bookStatus(b, prog(b, 0.985, 1))).toBe('finished')
  })
  it('a manual mark wins either way', () => {
    const b = book('A', { finished: true }), c = book('C', { finished: false })
    expect(bookStatus(b)).toBe('finished')
    expect(bookStatus(c, prog(c, 1, 1))).toBe('reading')
  })
})

describe('queryLibrary', () => {
  const novel = book('Dracula', { tag: 'novel', format: 'epub', author: 'Bram Stoker', tags: ['Horror', 'classic'] })
  const m1 = book('Harbor Vol 1', { tag: 'manga', series: 'Harbor' })
  const m2 = book('Harbor Vol 2', { tag: 'manga', series: 'harbor' })
  const comic = book('Iron Comet', { tag: 'comic', tags: ['sci-fi'] })
  const pdf = book('Field Notes', { tag: 'document', format: 'pdf', title: 'Café Notes' })
  const data: LibraryData = {
    books: [novel, m1, m2, comic, pdf],
    progress: [prog(novel, 0.5, 900), prog(m1, 1, 500), prog(comic, 0.2, 700)],
    collections: [{ id: 'c1', name: 'Want to read', color: '#e5c07b', order: 0, updatedAt: 1 }],
    items: [{ id: 'c1:' + m2.id, collectionId: 'c1', bookId: m2.id, updatedAt: 1 }, { id: 'c1:' + pdf.id, collectionId: 'c1', bookId: pdf.id, updatedAt: 1 }],
  }
  const titles = (r: ReturnType<typeof queryLibrary>) => r.items.map((i) => (i.kind === 'book' ? i.book.title : `[${i.name}: ${i.books.map((b) => b.title).join(', ')}]`))

  it('the last-read book is the newest progress, and the grid defaults to recently added', () => {
    const r = queryLibrary(data, {})
    expect(r.lastRead?.title).toBe('Dracula')
    expect(titles(r)).toEqual(['Café Notes', 'Iron Comet', '[Harbor: Harbor Vol 1, Harbor Vol 2]', 'Dracula'])
  })
  it('counts every tab', () => {
    expect(queryLibrary(data, {}).counts).toEqual({ all: 5, reading: 2, new: 2, finished: 1, c1: 2 })
  })
  it('status tabs keep series folders but only with matching volumes', () => {
    expect(titles(queryLibrary(data, { tab: 'finished' }))).toEqual(['Harbor Vol 1'])
    expect(titles(queryLibrary(data, { tab: 'new' }))).toEqual(['Café Notes', 'Harbor Vol 2'])
  })
  it('a collection tab shows its books', () => {
    expect(titles(queryLibrary(data, { tab: 'c1' }))).toEqual(['Café Notes', 'Harbor Vol 2'])
  })
  it('type chips combine (any of)', () => {
    expect(titles(queryLibrary(data, { types: ['novel', 'document'] }))).toEqual(['Café Notes', 'Dracula'])
  })
  it('search looks at title, author, series and tags, ignoring case and accents', () => {
    expect(titles(queryLibrary(data, { search: 'stoker' }))).toEqual(['Dracula'])
    expect(titles(queryLibrary(data, { search: 'HORROR' }))).toEqual(['Dracula'])
    expect(titles(queryLibrary(data, { search: 'cafe' }))).toEqual(['Café Notes'])
    expect(titles(queryLibrary(data, { search: 'harbor' }))).toEqual(['[Harbor: Harbor Vol 1, Harbor Vol 2]'])
    expect(titles(queryLibrary(data, { search: 'sci fi' }))).toEqual(['Iron Comet'])
  })
  it('sorts by recently read and by title', () => {
    expect(titles(queryLibrary(data, { sort: 'read' }))).toEqual(['Dracula', 'Iron Comet', '[Harbor: Harbor Vol 1, Harbor Vol 2]', 'Café Notes'])
    expect(titles(queryLibrary(data, { sort: 'title' }))).toEqual(['Café Notes', 'Dracula', '[Harbor: Harbor Vol 1, Harbor Vol 2]', 'Iron Comet'])
  })
  it('deleted books and their collection items are ignored', () => {
    const r = queryLibrary({ ...data, books: data.books.filter((b) => b !== pdf) }, { tab: 'c1' })
    expect(titles(r)).toEqual(['Harbor Vol 2'])
    expect(r.counts.c1).toBe(1)
  })
})

describe('hidden collections', () => {
  const setup = () => {
    const a = book('Public A'), b = book('Private B'), c = book('Private C', { series: 'Secret', volume: 1 }), d = book('Private D', { series: 'Secret', volume: 2 })
    const hid = { id: 'h', updatedAt: 1, name: 'Private', color: '#c678dd', order: 0, hidden: true as const }
    const club = { id: 'k', updatedAt: 1, name: 'Club', color: '#98c379', order: 1 }
    const items = [b, c, d].map((x) => ({ id: `h:${x.id}`, updatedAt: 1, collectionId: 'h', bookId: x.id }))
      .concat([a, b].map((x) => ({ id: `k:${x.id}`, updatedAt: 1, collectionId: 'k', bookId: x.id })))
    const data: LibraryData = { books: [a, b, c, d], progress: [prog(b, 0.4, 50), prog(a, 0.2, 10)], collections: [hid, club], items }
    return { a, b, c, d, data }
  }
  it('books in a hidden collection don’t show anywhere else: tabs, counts, search, other collections, Continue', () => {
    const { a, data } = setup()
    const all = queryLibrary(data, { tab: 'all' })
    expect(all.items.map((i) => (i.kind === 'book' ? i.book.title : i.name))).toEqual(['Public A'])
    expect(all.counts).toMatchObject({ all: 1, reading: 1, new: 0, k: 1, h: 3 })
    expect(all.lastRead?.id).toBe(a.id) // B was read more recently, but it's hidden
    expect(queryLibrary(data, { tab: 'all', search: 'private' }).items).toEqual([])
    expect(queryLibrary(data, { tab: 'k' }).items.map((i) => i.kind === 'book' && i.book.title)).toEqual(['Public A'])
  })
  it('opening the hidden collection shows only its books (series folders included), and Continue comes from it', () => {
    const { b, data } = setup()
    const r = queryLibrary(data, { tab: 'h' })
    expect(r.items.map((i) => (i.kind === 'book' ? i.book.title : `folder:${i.name}`)).sort()).toEqual(['Private B', 'folder:Secret'])
    expect(r.lastRead?.id).toBe(b.id)
  })
})

describe('series folder order', () => {
  it('volumes sort by number when known, so "v10" comes after "v9" whatever the titles say', () => {
    const v10 = book('Alpha', { series: 'S', volume: 10 }), v9 = book('Zeta', { series: 'S', volume: 9 })
    const r = queryLibrary({ books: [v10, v9], progress: [], collections: [], items: [] }, {})
    const f = r.items[0]; expect(f.kind === 'series' && f.books.map((b) => b.volume)).toEqual([9, 10])
  })
})

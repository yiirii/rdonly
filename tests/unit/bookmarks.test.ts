import { describe, it, expect } from 'vitest'
import { addBookmark, removeBookmark, bookmarksFor, isBookmarked, type BookmarkRecord } from '../../src/library/bookmarks'
import { deleteBook } from '../../src/library/editBook'
import { SYNC_COLS } from '../../src/sync/outbox'
import { memFiles, memRecords } from './fakes'

describe('bookmarks', () => {
  it('add, list in reading order, remove (tombstoned so the delete syncs)', async () => {
    const r = memRecords()
    const b2 = await addBookmark(r, 'book', { locator: 'page:40', percent: 0.4, label: '41 / 100' })
    await addBookmark(r, 'book', { locator: 'page:10', percent: 0.1, label: '11 / 100' })
    await addBookmark(r, 'other', { locator: 'page:5', percent: 0.05, label: '6 / 100' })
    expect((await bookmarksFor(r, 'book')).map((b) => b.locator)).toEqual(['page:10', 'page:40'])
    await removeBookmark(r, b2.id)
    expect((await bookmarksFor(r, 'book')).map((b) => b.locator)).toEqual(['page:10'])
    expect((await r.get<BookmarkRecord>('bookmarks', b2.id))?.deleted).toBe(true)
  })
  it('the same place twice is one bookmark', async () => {
    const r = memRecords()
    await addBookmark(r, 'book', { locator: 'page:3', percent: 0.03, label: '4' })
    await addBookmark(r, 'book', { locator: 'page:3', percent: 0.03, label: '4' })
    expect(await bookmarksFor(r, 'book')).toHaveLength(1)
  })
  it('knows when the page you are on is bookmarked (same page for comics and PDFs, nearby for novels)', () => {
    const list = [{ locator: 'page:3', percent: 0.03 }, { locator: 'scroll:7:0.420', percent: 0.07 }, { locator: 'epubcfi(/6/4!/4/2/1:0)', percent: 0.2501 }] as BookmarkRecord[]
    expect(isBookmarked(list, { locator: 'page:3', percent: 0.03 })?.locator).toBe('page:3')
    expect(isBookmarked(list, { locator: 'scroll:7:0.900', percent: 0.079 })?.locator).toBe('scroll:7:0.420')
    expect(isBookmarked(list, { locator: 'page:7:0.100', percent: 0.08 })).toBeUndefined() // different kind of place
    expect(isBookmarked(list, { locator: 'epubcfi(/6/4!/4/2/1:40)', percent: 0.2504 })?.percent).toBe(0.2501)
    expect(isBookmarked(list, { locator: 'epubcfi(/6/8!/4/2/1:0)', percent: 0.31 })).toBeUndefined()
  })
  it('bookmarks sync, and go when their book is deleted', async () => {
    expect(SYNC_COLS).toContain('bookmarks')
    const r = memRecords(), f = memFiles()
    await r.put('books', { id: 'book', updatedAt: 1 })
    await addBookmark(r, 'book', { locator: 'page:1', percent: 0.1, label: '2' })
    await deleteBook(r, f, 'book')
    expect(await bookmarksFor(r, 'book')).toHaveLength(0)
  })
})

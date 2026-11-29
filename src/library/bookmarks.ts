import type { BaseRecord, RecordStore } from '../storage/types'

export interface BookmarkRecord extends BaseRecord { bookId: string; locator: string; percent: number; label: string; createdAt: number }
export interface Place { locator: string; percent: number; label?: string }

/** Same place → same id, so marking a page twice keeps one bookmark (and two devices agree on it). */
const idFor = (bookId: string, locator: string) => {
  let h = 0x811c9dc5
  for (const ch of `${bookId}|${locator}`) h = Math.imul(h ^ ch.charCodeAt(0), 0x01000193) >>> 0
  return `${bookId.slice(0, 16)}-${h.toString(36)}`
}

export async function addBookmark(r: RecordStore, bookId: string, at: Place, now = Date.now): Promise<BookmarkRecord> {
  const id = idFor(bookId, at.locator)
  const prev = await r.get<BookmarkRecord>('bookmarks', id)
  const t = now()
  const rec: BookmarkRecord = { id, bookId, locator: at.locator, percent: at.percent, label: at.label ?? `${Math.round(at.percent * 100)}%`, createdAt: prev && !prev.deleted ? prev.createdAt : t, updatedAt: Math.max(t, (prev?.updatedAt ?? 0) + 1) }
  await r.put('bookmarks', rec)
  return rec
}
export const removeBookmark = (r: RecordStore, id: string) => r.remove('bookmarks', id)

/** A book's bookmarks in reading order. */
export async function bookmarksFor(r: RecordStore, bookId: string): Promise<BookmarkRecord[]> {
  return (await r.list<BookmarkRecord>('bookmarks')).filter((b) => b.bookId === bookId).sort((a, z) => a.percent - z.percent)
}

/** The bookmark for the place you're on, if any: the same page (comics, webtoons, PDFs) or within ~0.1% (novels). */
export function isBookmarked(list: BookmarkRecord[], at: Place): BookmarkRecord | undefined {
  const page = (l: string) => /^(page|scroll):(\d+)/.exec(l)
  const p = page(at.locator)
  if (p) return list.find((b) => { const q = page(b.locator); return !!q && q[1] === p[1] && q[2] === p[2] })
  return list.find((b) => b.locator === at.locator || (!page(b.locator) && Math.abs(b.percent - at.percent) < 0.001))
}

/** Tells an open reader that bookmarks changed elsewhere (e.g. synced from your other device). */
const listeners = new Set<() => void>()
export const onBookmarksChanged = (fn: () => void) => { listeners.add(fn); return () => { listeners.delete(fn) } }
export const bookmarksChanged = () => { for (const f of listeners) f() }

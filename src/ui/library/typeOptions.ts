import type { BookTag } from '../../core/tags'

/** The kinds of series you can pick. Manhwa reads like a webtoon (one long vertical scroll), so they share a type. */
export const SERIES_TYPES: { tag: BookTag; label: string }[] = [
  { tag: 'manga', label: 'Manga' }, { tag: 'webtoon', label: 'Manhwa / Webtoon' }, { tag: 'comic', label: 'Comic' },
  { tag: 'novel', label: 'Novel' }, { tag: 'document', label: 'Document' },
]
/** What most of these books already are (ties: the first one's). */
export function commonTag(tags: BookTag[]): BookTag {
  const n = new Map<BookTag, number>(); for (const t of tags) n.set(t, (n.get(t) ?? 0) + 1)
  return [...n.entries()].sort((a, z) => z[1] - a[1])[0]?.[0] ?? 'comic'
}

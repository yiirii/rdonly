import { describe, it, expect } from 'vitest'
import { suggestSeries, parseVolume } from '../../src/library/suggestSeries'
import type { BookRecord } from '../../src/library/types'

let n = 0
const book = (title: string, o: Partial<BookRecord> = {}): BookRecord =>
  ({ id: `b${++n}`, updatedAt: 1, title, format: 'cbz', tag: 'manga', fileName: `${title}.cbz`, fileSize: 1, addedAt: n, ...o })
const names = (s: ReturnType<typeof suggestSeries>) => s.map((g) => `${g.name}: ${g.books.map((b) => b.volume).join(',')}`)

describe('parseVolume', () => {
  it.each([
    ['Berserk v01', 'Berserk', 1], ['Berserk Vol. 2', 'Berserk', 2], ['Berserk Volume 03', 'Berserk', 3],
    ['berserk_v04_[Dark Horse]', 'berserk', 4], ['Berserk - 05 (2003) (Digital)', 'Berserk', 5],
    ['One Piece #12', 'One Piece', 12], ['Vinland Saga Book 6', 'Vinland Saga', 6], ['Spy x Family v10.5', 'Spy x Family', 10.5],
    ['Berserk v01 - The Black Swordsman', 'Berserk', 1], ['[Group] Monster 07', 'Monster', 7], ['Dune', 'Dune', undefined],
  ])('%s → %s %s', (t, base, vol) => {
    const p = parseVolume(t)
    expect(p.base).toBe(base); expect(p.volume).toBe(vol)
  })
})

describe('suggestSeries', () => {
  it('groups numbered volumes even when the naming varies a little', () => {
    const books = [book('Berserk v01'), book('Berserk Vol. 2'), book('berserk_v03_[DH]'), book('Berserk - 04 (Digital)'), book('Dune'), book('Monster 01'), book('Monster v2')]
    expect(names(suggestSeries(books))).toEqual(['Berserk: 1,2,3,4', 'Monster: 1,2'])
  })
  it('tolerates a one-letter slip in the name', () => {
    expect(names(suggestSeries([book('Vinland Saga v01'), book('Vinland Sage v02'), book('Vinland Saga v03')]))).toEqual(['Vinland Saga: 1,2,3'])
  })
  it('needs at least two numbered books; different titles stay apart', () => {
    expect(suggestSeries([book('Berserk v01'), book('Dune'), book('Monster 1')])).toEqual([])
  })
  it('new volumes of a series you already have are offered to join it, under its name', () => {
    const s = suggestSeries([book('Berserk 1', { series: 'Berserk' }), book('Berserk 2', { series: 'Berserk' }), book('Berserk v03')])
    expect(s).toHaveLength(1)
    expect(s[0]).toMatchObject({ name: 'Berserk', joins: true })
    expect(s[0].books.map((b) => b.volume)).toEqual([3])
  })
  it('only suggests groups touching the books just imported, and never one you said "Not now" to', () => {
    const old1 = book('Monster 01'), old2 = book('Monster 02'), n1 = book('Pluto v1'), n2 = book('Pluto v2')
    expect(names(suggestSeries([old1, old2, n1, n2], { onlyWith: new Set([n1.id]) }))).toEqual(['Pluto: 1,2'])
    const [p] = suggestSeries([n1, n2])
    expect(suggestSeries([n1, n2], { dismissed: new Set([p.key]) })).toEqual([])
    expect(suggestSeries([n1, n2, book('Pluto v3')], { dismissed: new Set([p.key]) })).toHaveLength(1) // a new volume: worth asking again
  })
})

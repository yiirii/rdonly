import { fold } from './query'
import { seriesKey } from './series'
import type { BookRecord } from './types'

export interface SeriesSuggestion {
  /** Stable for this exact set of books, so "Not now" sticks until a new volume turns up. */
  key: string
  name: string
  /** Books to put in the series (those not in it yet), with the volume number read from the name. */
  books: { id: string; title: string; volume: number }[]
  /** True when they'd join a series you already have. */
  joins: boolean
}

const MARKER = /(?:^|[\s_\-.(])(?:v|vol|volume|book|bk|tome|t|#|no|part|pt)\.?\s*_?(\d+(?:\.\d+)?)(?!\d)/gi
const TRAILING = /(?:^|[\s_\-#])(\d+(?:\.\d+)?)\s*$/

/** "Berserk v01 - The Black Swordsman [DH] (2003)" → { base: "Berserk", volume: 1 }. */
export function parseVolume(raw: string): { base: string; volume?: number } {
  let s = raw.replace(/\.(cbz|cbr|cb7|zip|rar|7z|epub|pdf)$/i, '')
  s = s.replace(/\[[^\]]*\]|\([^)]*\)|\{[^}]*\}/g, ' ').replace(/_/g, ' ').replace(/\s+/g, ' ').trim()
  let m: RegExpExecArray | null, last: RegExpExecArray | null = null
  MARKER.lastIndex = 0
  while ((m = MARKER.exec(s))) last = m
  let volume: number | undefined, base = s
  if (last) { volume = Number(last[1]); base = s.slice(0, last.index) }
  else {
    // "Berserk - 05 - Subtitle" / "Monster 07": a number standing on its own after the name
    const dash = /^(.*?\S)\s+-\s+(\d+(?:\.\d+)?)(?:\s+-\s+.*)?$/.exec(s)
    const t = dash ?? TRAILING.exec(s)
    if (t && (dash ? dash[1] : s.slice(0, t.index)).trim()) { volume = Number(dash ? dash[2] : t[1]); base = dash ? dash[1] : s.slice(0, t.index) }
  }
  base = base.replace(/[\s\-–—:,.#]+$/, '').trim()
  return { base: base || s, volume }
}

function close(a: string, b: string): boolean {
  if (a === b) return true
  const max = Math.min(a.length, b.length) >= 10 ? 2 : Math.min(a.length, b.length) >= 5 ? 1 : 0
  if (!max || Math.abs(a.length - b.length) > max) return false
  // Levenshtein with an early exit
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i)
  for (let i = 1; i <= a.length; i++) {
    const cur = [i]; let best = i
    for (let j = 1; j <= b.length; j++) { cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); best = Math.min(best, cur[j]) }
    if (best > max) return false
    prev = cur
  }
  return prev[b.length] <= max
}

/** Books whose names say they're numbered volumes of the same thing (allowing small spelling slips). */
export function suggestSeries(books: BookRecord[], opts: { onlyWith?: Set<string>; dismissed?: Set<string> } = {}): SeriesSuggestion[] {
  type Entry = { b: BookRecord; base: string; key: string; volume: number }
  const entries: Entry[] = []
  for (const b of books) {
    if (b.deleted) continue
    let p = parseVolume(b.title)
    if (p.volume === undefined) p = parseVolume(b.fileName)
    if (p.volume === undefined) continue
    entries.push({ b, base: p.base, key: fold(p.base), volume: p.volume })
  }
  // Cluster by name, tolerant of tiny slips; the most common spelling names the cluster.
  const clusters: Entry[][] = []
  for (const e of entries) {
    const home = clusters.find((c) => close(c[0].key, e.key) || (e.b.series && c.some((x) => x.b.series && seriesKey(x.b.series) === seriesKey(e.b.series!))))
    if (home) home.push(e); else clusters.push([e])
  }
  const out: SeriesSuggestion[] = []
  for (const c of clusters) {
    if (c.length < 2) continue
    const loose = c.filter((e) => !e.b.series?.trim())
    if (!loose.length) continue
    if (opts.onlyWith && !loose.some((e) => opts.onlyWith!.has(e.b.id))) continue
    const existing = c.find((e) => e.b.series?.trim())?.b.series?.trim()
    const spellings = new Map<string, number>()
    for (const e of c) spellings.set(e.base, (spellings.get(e.base) ?? 0) + 1)
    const name = existing ?? [...spellings.entries()].sort((a, z) => z[1] - a[1] || Number(/[A-Z]/.test(z[0])) - Number(/[A-Z]/.test(a[0])))[0][0]
    const key = `${fold(name)}|${loose.map((e) => e.b.id).sort().join(',')}`
    if (opts.dismissed?.has(key)) continue
    out.push({ key, name, joins: !!existing, books: loose.sort((a, z) => a.volume - z.volume).map((e) => ({ id: e.b.id, title: e.b.title, volume: e.volume })) })
  }
  return out
}

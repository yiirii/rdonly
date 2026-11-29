import { createStore, useStore } from 'zustand'
import { getRecordStore } from '../storage/select'
import type { BaseRecord } from '../storage/types'

import { FONTS, type FontId } from '../reader/novel/fontList'
import { READING_THEMES } from '../reader/novel/themes'
import { APP_THEMES, CORNERS, DEFAULT_TAG_COLOURS, isHex, TITLE_FONTS, type AppTheme, type Corners } from '../ui/appearance'
import type { BookTag } from '../core/tags'

export type PageTurn = 'glide' | 'fold' | 'scroll'
export type Margins = 'narrow' | 'normal' | 'wide'
export interface Settings {
  theme: string
  font: FontId
  /** percent of the book's normal size */
  fontSize: number
  lineHeight: 1.4 | 1.6 | 1.8
  margins: Margins
  /** two columns side by side on wide screens */
  columns: boolean
  pageTurn: PageTurn
  /** library cover size multiplier, per device */
  coverSize: number
  /** the app's own look (synced) */
  appTheme: AppTheme
  accent: string
  corners: Corners
  titleFont: string
  tagColours: Record<BookTag, string>
  /** library layout and feel (this device only) */
  libraryView: 'grid' | 'list'
  coverLabels: 'full' | 'title' | 'none'
  coverProgress: boolean
  coverStyle: 'book' | 'flat' | 'clean'
  showContinue: boolean
  startTab: 'all' | 'reading' | 'new' | 'finished' | 'last'
  lastTab: string
  librarySort: 'added' | 'read' | 'title'
  motion: 'playful' | 'calm' | 'minimal'
  hoverLift: boolean
  /** order of the type sections on the All tab (this device) */
  typeOrder: BookTag[]
  /** reading extras */
  tapZones: 'sides' | 'forward' | 'off'
  /** 0 (off) … 0.6: a dark veil over the page */
  dim: number
  readingInfo: 'none' | 'progress' | 'page'
  /** default way each comic type reads (synced) */
  typeModes: { manga: ComicModeName; comic: ComicModeName; webtoon: ComicModeName }
}
export type ComicModeName = 'paged-ltr' | 'paged-rtl' | 'webtoon'
export const DEFAULT_SETTINGS: Settings = { theme: 'night', font: 'newsreader', fontSize: 100, lineHeight: 1.6, margins: 'normal', columns: true, pageTurn: 'glide', coverSize: 1, appTheme: 'dark', accent: '#7aa2f7', corners: 'soft', titleFont: 'newsreader', tagColours: { ...DEFAULT_TAG_COLOURS },
  libraryView: 'grid', coverLabels: 'full', coverProgress: true, coverStyle: 'book', showContinue: true, startTab: 'all', lastTab: 'all', librarySort: 'added', motion: 'playful', hoverLift: true, typeOrder: ['novel', 'manga', 'webtoon', 'comic', 'document'],
  tapZones: 'sides', dim: 0, readingInfo: 'none', typeModes: { manga: 'paged-rtl', comic: 'paged-ltr', webtoon: 'webtoon' } }

/** Settings that only make sense on this device and must never sync. */
export const LOCAL_ONLY_SETTINGS = ['fontSize', 'pageTurn', 'columns', 'coverSize', 'haptics', 'windowBounds', 'deviceId',
  'libraryView', 'coverLabels', 'coverProgress', 'coverStyle', 'showContinue', 'startTab', 'lastTab', 'librarySort', 'motion', 'hoverLift', 'typeOrder', 'tapZones', 'dim', 'readingInfo'] as const

/** Anything unknown (older versions, other devices) falls back to the default. */
export function normalizeSettings(raw: Partial<Record<keyof Settings, unknown>>): Partial<Settings> {
  const out: Partial<Settings> = {}
  const ok = <K extends keyof Settings>(k: K, valid: (v: unknown) => boolean) => {
    if (raw[k] === undefined) return
    out[k] = (valid(raw[k]) ? raw[k] : DEFAULT_SETTINGS[k]) as Settings[K]
  }
  ok('theme', (v) => READING_THEMES.some((t) => t.id === v))
  ok('font', (v) => FONTS.some((f) => f.id === v))
  ok('fontSize', (v) => typeof v === 'number' && v >= 70 && v <= 180)
  ok('lineHeight', (v) => v === 1.4 || v === 1.6 || v === 1.8)
  ok('margins', (v) => v === 'narrow' || v === 'normal' || v === 'wide')
  ok('columns', (v) => typeof v === 'boolean')
  ok('pageTurn', (v) => v === 'glide' || v === 'fold' || v === 'scroll')
  ok('coverSize', (v) => typeof v === 'number' && v >= 0.75 && v <= 1.4)
  ok('appTheme', (v) => typeof v === 'string' && v in APP_THEMES)
  ok('accent', isHex)
  ok('corners', (v) => typeof v === 'string' && v in CORNERS)
  ok('titleFont', (v) => TITLE_FONTS.includes(v as string))
  const oneOf = (...xs: unknown[]) => (v: unknown) => xs.includes(v)
  const bool = (v: unknown) => typeof v === 'boolean'
  ok('libraryView', oneOf('grid', 'list'))
  ok('coverLabels', oneOf('full', 'title', 'none'))
  ok('coverProgress', bool)
  ok('coverStyle', oneOf('book', 'flat', 'clean'))
  ok('showContinue', bool)
  ok('startTab', oneOf('all', 'reading', 'new', 'finished', 'last'))
  ok('lastTab', (v) => typeof v === 'string' && v.length < 80)
  ok('librarySort', oneOf('added', 'read', 'title'))
  ok('motion', oneOf('playful', 'calm', 'minimal'))
  ok('hoverLift', bool)
  ok('typeOrder', (v) => Array.isArray(v) && v.length === 5 && [...v].sort().join() === [...DEFAULT_SETTINGS.typeOrder].sort().join())
  ok('tapZones', oneOf('sides', 'forward', 'off'))
  ok('dim', (v) => typeof v === 'number' && v >= 0 && v <= 0.6)
  ok('readingInfo', oneOf('none', 'progress', 'page'))
  if (raw.typeModes !== undefined) {
    const t = (raw.typeModes && typeof raw.typeModes === 'object' ? raw.typeModes : {}) as Record<string, unknown>
    const modes = ['paged-ltr', 'paged-rtl', 'webtoon']
    out.typeModes = Object.fromEntries(Object.entries(DEFAULT_SETTINGS.typeModes).map(([k, d]) => [k, modes.includes(t[k] as string) ? t[k] : d])) as Settings['typeModes']
  }
  if (raw.tagColours !== undefined) {
    const t = (raw.tagColours && typeof raw.tagColours === 'object' ? raw.tagColours : {}) as Record<string, unknown>
    out.tagColours = Object.fromEntries(Object.entries(DEFAULT_TAG_COLOURS).map(([k, d]) => [k, isHex(t[k]) ? (t[k] as string).toLowerCase() : d])) as Settings['tagColours']
  }
  return out
}
const isLocal = (k: string) => (LOCAL_ONLY_SETTINGS as readonly string[]).includes(k)

interface SettingRecord extends BaseRecord { value: unknown }
const LOCAL_PREFIX = 'rdonly.local.'

interface SettingsState extends Settings { loaded: boolean; load(): Promise<void>; set<K extends keyof Settings>(k: K, v: Settings[K]): void }

export const settingsStore = createStore<SettingsState>()((set) => ({
  ...DEFAULT_SETTINGS,
  loaded: false,
  async load() {
    const synced = await getRecordStore().list<SettingRecord>('settings')
    const next: Partial<Settings> = {}
    for (const r of synced) if (r.id in DEFAULT_SETTINGS && !isLocal(r.id)) (next as Record<string, unknown>)[r.id] = r.value
    for (const k of Object.keys(DEFAULT_SETTINGS)) {
      if (!isLocal(k)) continue
      try { const v = localStorage.getItem(LOCAL_PREFIX + k); if (v !== null) (next as Record<string, unknown>)[k] = JSON.parse(v) } catch { /* ignore */ }
    }
    set({ ...normalizeSettings(next), loaded: true })
  },
  set(k, v) {
    set({ [k]: v } as Partial<SettingsState>)
    if (isLocal(k)) { try { localStorage.setItem(LOCAL_PREFIX + k, JSON.stringify(v)) } catch { /* ignore */ } }
    else void (async () => {
      const r = getRecordStore(); const cur = await r.get<SettingRecord>('settings', k)
      await r.put<SettingRecord>('settings', { id: k, value: v, updatedAt: Math.max(Date.now(), (cur?.updatedAt ?? 0) + 1) })
    })()
  },
}))
export const useSettings = <T,>(sel: (s: SettingsState) => T) => useStore(settingsStore, sel)

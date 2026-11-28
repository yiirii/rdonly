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
}
export const DEFAULT_SETTINGS: Settings = { theme: 'night', font: 'newsreader', fontSize: 100, lineHeight: 1.6, margins: 'normal', columns: true, pageTurn: 'glide', coverSize: 1, appTheme: 'dark', accent: '#7aa2f7', corners: 'soft', titleFont: 'newsreader', tagColours: { ...DEFAULT_TAG_COLOURS } }

/** Settings that only make sense on this device and must never sync. */
export const LOCAL_ONLY_SETTINGS = ['fontSize', 'pageTurn', 'columns', 'coverSize', 'haptics', 'windowBounds', 'deviceId'] as const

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

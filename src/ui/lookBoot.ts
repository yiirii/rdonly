import { settingsStore, DEFAULT_SETTINGS, normalizeSettings } from '../state/settings'
import { applyAppearance, type Look } from './appearance'

const KEY = 'rdonly.look'
const pick = (s: Look): Look => ({ appTheme: s.appTheme, accent: s.accent, corners: s.corners, titleFont: s.titleFont, tagColours: s.tagColours })

/** Paint the last-used look before anything renders (no dark flash for Light users), then follow the settings. */
export function bootLook() {
  let cached: Partial<Look> = {}
  try { cached = normalizeSettings(JSON.parse(localStorage.getItem(KEY) ?? '{}')) as Partial<Look> } catch { /* first run */ }
  applyAppearance(pick({ ...DEFAULT_SETTINGS, ...cached }))
  let last = ''
  const follow = () => {
    const look = pick(settingsStore.getState())
    const key = JSON.stringify(look)
    if (key === last) return
    last = key
    applyAppearance(look)
    if (settingsStore.getState().loaded) { try { localStorage.setItem(KEY, key) } catch { /* ignore */ } }
  }
  settingsStore.subscribe(follow)
  if (!settingsStore.getState().loaded) void settingsStore.getState().load()
}

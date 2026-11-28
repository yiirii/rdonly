import { describe, it, expect } from 'vitest'
import { APP_THEMES, appearanceVars, onAccent, ACCENTS, TYPE_SWATCHES, DEFAULT_TAG_COLOURS } from '../../src/ui/appearance'
import { normalizeSettings, DEFAULT_SETTINGS } from '../../src/state/settings'

const lum = (hex: string) => { const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2] }
const contrast = (a: string, b: string) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05) }

describe('app themes', () => {
  it('five themes, each with readable text (≥ 7:1) and readable secondary text (≥ 4.5:1)', () => {
    expect(Object.keys(APP_THEMES)).toEqual(['dark', 'dim', 'oled', 'light', 'paper'])
    for (const t of Object.values(APP_THEMES)) {
      expect(contrast(t.vars['--text'], t.vars['--bg']), t.label).toBeGreaterThanOrEqual(7)
      expect(contrast(t.vars['--text-dim'], t.vars['--surface']), `${t.label} dim`).toBeGreaterThanOrEqual(4.5)
    }
  })
  it('text on an accent button is dark or light, whichever reads better', () => {
    for (const a of ACCENTS) expect(contrast(onAccent(a.hex), a.hex), a.label).toBeGreaterThanOrEqual(4.5)
  })
  it('every type swatch is a flat hex colour, and there are plenty of them', () => {
    expect(TYPE_SWATCHES.length).toBeGreaterThanOrEqual(16)
    for (const s of TYPE_SWATCHES) expect(s).toMatch(/^#[0-9a-f]{6}$/)
  })
  it('produces the CSS values for the chosen look: theme, accent, type colours, corners, title font', () => {
    const v = appearanceVars({ ...DEFAULT_SETTINGS, appTheme: 'light', accent: '#98c379', corners: 'round', titleFont: 'vollkorn', tagColours: { ...DEFAULT_TAG_COLOURS, manga: '#123456' } })
    expect(v['--bg']).toBe(APP_THEMES.light.vars['--bg'])
    expect(v['--accent']).toBe('#98c379')
    expect(v['--tag-manga']).toBe('#123456')
    expect(Number(v['--rk'])).toBeGreaterThan(1)
    expect(v['--font-book']).toContain('Vollkorn')
  })
})

describe('appearance settings from another device or an older version', () => {
  it('keeps good values and replaces junk with the defaults', () => {
    const n = normalizeSettings({ appTheme: 'paper', accent: '#c678dd', corners: 'sharp', titleFont: 'spectral', tagColours: { novel: '#abcdef', manga: 'red', comic: 42 } } as never)
    expect(n).toMatchObject({ appTheme: 'paper', accent: '#c678dd', corners: 'sharp', titleFont: 'spectral' })
    expect(n.tagColours).toEqual({ ...DEFAULT_TAG_COLOURS, novel: '#abcdef' })
    expect(normalizeSettings({ appTheme: 'neon', accent: 'blue', corners: 'wobbly', titleFont: 'comic-sans' } as never)).toMatchObject({ appTheme: 'dark', accent: DEFAULT_SETTINGS.accent, corners: 'soft', titleFont: 'newsreader' })
  })
})

describe('accent used as text', () => {
  it('stays readable (≥ 4.5:1) on every theme, for every accent', () => {
    for (const [id, t] of Object.entries(APP_THEMES)) for (const a of ACCENTS) {
      const v = appearanceVars({ ...DEFAULT_SETTINGS, appTheme: id as never, accent: a.hex })
      expect(contrast(v['--accent-text'], t.vars['--surface']), `${a.label} on ${id}`).toBeGreaterThanOrEqual(4.5)
    }
  })
})

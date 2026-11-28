import type { BookTag } from '../core/tags'
import { FONTS } from '../reader/novel/fontList'

/** App themes: flat colours only. Each keeps body text ≥ 7:1 and secondary text ≥ 4.5:1. */
export const APP_THEMES = {
  dark: { label: 'Dark', scheme: 'dark', vars: { '--bg': '#111214', '--surface': '#1b1d21', '--surface-2': '#25282d', '--text': '#e6e3dc', '--text-dim': '#8f8c86', '--edge': 'rgba(255,255,255,.06)', '--lip': '#0b0c0e' } },
  dim: { label: 'Dim', scheme: 'dark', vars: { '--bg': '#1d2027', '--surface': '#262a33', '--surface-2': '#30353f', '--text': '#ebe8e2', '--text-dim': '#a3a199', '--edge': 'rgba(255,255,255,.07)', '--lip': '#15171c' } },
  oled: { label: 'OLED black', scheme: 'dark', vars: { '--bg': '#000000', '--surface': '#0f1012', '--surface-2': '#1b1d21', '--text': '#e6e3dc', '--text-dim': '#8f8c86', '--edge': 'rgba(255,255,255,.07)', '--lip': '#000000' } },
  light: { label: 'Light', scheme: 'light', vars: { '--bg': '#f3f2ef', '--surface': '#ffffff', '--surface-2': '#e8e6e1', '--text': '#1c1b19', '--text-dim': '#63605a', '--edge': 'rgba(255,255,255,.9)', '--lip': '#cfccc5' } },
  paper: { label: 'Paper', scheme: 'light', vars: { '--bg': '#eee5d3', '--surface': '#f8f2e5', '--surface-2': '#e4d9c3', '--text': '#2a251f', '--text-dim': '#6b5f50', '--edge': 'rgba(255,255,255,.7)', '--lip': '#c7b99c' } },
} as const
export type AppTheme = keyof typeof APP_THEMES

export const ACCENTS = [
  { hex: '#7aa2f7', label: 'Blue' }, { hex: '#98c379', label: 'Green' }, { hex: '#e5c07b', label: 'Amber' }, { hex: '#e06c75', label: 'Rose' },
  { hex: '#c678dd', label: 'Violet' }, { hex: '#56b6c2', label: 'Teal' }, { hex: '#d19a66', label: 'Orange' }, { hex: '#a9a49a', label: 'Stone' },
] as const

export const DEFAULT_TAG_COLOURS: Record<BookTag, string> = { novel: '#c8a96a', manga: '#e06c75', webtoon: '#56b6c2', comic: '#e5c07b', document: '#8d8a84' }
/** Hand-picked flat colours that sit well on every theme. */
export const TYPE_SWATCHES = [
  '#e06c75', '#e88a6f', '#d19a66', '#e5c07b', '#c8a96a', '#b5bd68', '#98c379', '#6fbf9e',
  '#56b6c2', '#61afef', '#7aa2f7', '#9d8ff0', '#c678dd', '#e48fbf', '#8d8a84', '#5c6370',
]

export const CORNERS = { sharp: 0.4, soft: 1, round: 1.6 } as const
export type Corners = keyof typeof CORNERS
export const TITLE_FONTS: string[] = FONTS.filter((f) => f.kind !== 'book').map((f) => f.id)

const HEX = /^#[0-9a-f]{6}$/i
export const isHex = (v: unknown): v is string => typeof v === 'string' && HEX.test(v)
const luminance = (hex: string) => {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]
}
/** Text colour on an accent-coloured button: whichever of near-black or near-white reads better. */
export function onAccent(hex: string): string {
  const L = luminance(hex)
  return (L + 0.05) / (0.0117 + 0.05) >= (1.05) / (L + 0.05) ? '#0f1420' : '#ffffff'
}

const contrastOf = (a: string, b: string) => { const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05) }
const mix = (hex: string, to: number, t: number) => '#' + [1, 3, 5].map((i) => Math.round(parseInt(hex.slice(i, i + 2), 16) * (1 - t) + to * t).toString(16).padStart(2, '0')).join('')
/** The accent as text: nudged darker (light themes) or lighter (dark themes) just until it reads at ≥ 4.5:1. */
export function accentText(accent: string, surface: string, scheme: 'light' | 'dark'): string {
  for (let t = 0; t <= 1; t += 0.05) { const c = mix(accent, scheme === 'light' ? 0 : 255, t); if (contrastOf(c, surface) >= 4.6) return c }
  return scheme === 'light' ? '#000000' : '#ffffff'
}

export interface Look { appTheme: AppTheme; accent: string; corners: Corners; titleFont: string; tagColours: Record<BookTag, string> }

/** The CSS custom properties for a look. */
export function appearanceVars(s: Look): Record<string, string> {
  const t = APP_THEMES[s.appTheme] ?? APP_THEMES.dark
  const font = FONTS.find((f) => f.id === s.titleFont && f.kind !== 'book') ?? FONTS[0]
  const v: Record<string, string> = { ...t.vars, '--accent': s.accent, '--on-accent': onAccent(s.accent), '--accent-text': accentText(s.accent, t.vars['--surface'], t.scheme), '--rk': String(CORNERS[s.corners] ?? 1), '--font-book': font.family }
  for (const [tag, c] of Object.entries({ ...DEFAULT_TAG_COLOURS, ...s.tagColours })) v[`--tag-${tag}`] = c
  return v
}

/** Put the look on the page (and the browser/phone chrome colour). */
export function applyAppearance(s: Look) {
  const root = document.documentElement
  for (const [k, val] of Object.entries(appearanceVars(s))) root.style.setProperty(k, val)
  const t = APP_THEMES[s.appTheme] ?? APP_THEMES.dark
  root.style.colorScheme = t.scheme
  root.dataset.scheme = t.scheme
  let meta = document.querySelector('meta[name="theme-color"]')
  if (!meta) { meta = document.createElement('meta'); meta.setAttribute('name', 'theme-color'); document.head.append(meta) }
  meta.setAttribute('content', t.vars['--bg'])
}

import { tapAction } from '../tapZones'
import { useEffect, useRef, useState } from 'react'
import { useShallow } from 'zustand/react/shallow'
import { settingsStore, useSettings, type Settings } from '../../state/settings'
import type { ReaderModeProps } from '../types'
import { closeReader } from '../../state/route'
import { fontFaces } from './fonts'
import { fontById } from './fontList'
import { ReadingSettings } from './ReadingSettings'
import { themeById } from './themes'
import { createGlide } from './glide'
import { createFold } from './fold'

type FoliateView = HTMLElement & {
  open(f: Blob): Promise<void>; init(o: { lastLocation?: string; showTextStart?: boolean }): Promise<void>
  goLeft(): void; goRight(): void; goToFraction(f: number): Promise<void>; close(): void
  isFixedLayout: boolean; renderer: HTMLElement & { setStyles?(s: string): void }
}
type Relocate = { cfi: string; fraction: number; tocItem?: { label?: string } }

const MARGINS = { narrow: { margin: '32px', gap: '4%', inline: '760px' }, normal: { margin: '44px', gap: '7%', inline: '640px' }, wide: { margin: '56px', gap: '12%', inline: '560px' } }

/** Page geometry: margins and how many columns fit side by side. */
function applyLayout(r: HTMLElement, s: Pick<Settings, 'margins' | 'columns'>) {
  const m = MARGINS[s.margins] ?? MARGINS.normal
  r.setAttribute('margin', m.margin); r.setAttribute('gap', m.gap)
  r.setAttribute('max-inline-size', m.inline); r.setAttribute('max-column-count', s.columns ? '2' : '1')
}

function bookCss(s: Pick<Settings, 'theme' | 'font' | 'fontSize' | 'lineHeight'>) {
  const t = themeById(s.theme)
  const f = fontById(s.font)
  const family = f.family
  return `${fontFaces()}
html { background: ${t.bg} !important; color: ${t.fg} !important; color-scheme: ${t.tone}; }
body { color: ${t.fg} !important; background: transparent !important; font-size: ${Math.round(s.fontSize * f.scale)}% !important;
  ${family ? `font-family: ${family} !important;` : ''} -webkit-font-smoothing: antialiased; }
${family ? `p, li, blockquote, dd, span, div, h1, h2, h3, h4 { font-family: inherit !important; }` : ''}
body, p, li, blockquote, dd { line-height: ${s.lineHeight} !important; }
p { hyphens: auto; -webkit-hyphens: auto; }
a:any-link { color: ${t.link} !important; }
::selection { background: ${t.selection}; }
img, svg { max-width: 100%; }`
}

/** Novels: foliate-js lays out the pages; we style them and drive navigation. */
export function NovelMode({ book, file, initial, onProgress, chrome, setChromeExtras, onError }: ReaderModeProps) {
  const host = useRef<HTMLDivElement>(null)
  const view = useRef<FoliateView>()
  const [cfi, setCfi] = useState<string>()
  const [layout, setLayout] = useState<'reflow' | 'fixed'>()
  const [fraction, setFraction] = useState(initial?.percent ?? 0)
  const [sheetOpen, setSheetOpen] = useState(false)
  const s = useSettings(useShallow((x) => ({ theme: x.theme, font: x.font, fontSize: x.fontSize, lineHeight: x.lineHeight, margins: x.margins, columns: x.columns, pageTurn: x.pageTurn })))
  const theme = themeById(s.theme)
  const toggle = useRef(chrome.toggle); toggle.current = chrome.toggle
  const revealRef = useRef(chrome.reveal); revealRef.current = chrome.reveal
  const glide = useRef(createGlide(() => host.current, () => matchMedia('(prefers-reduced-motion: reduce)').matches)).current
  /** Taps, keys and clicks glide; touch swipes keep foliate's own finger-following scroll. */
  const box = useRef<HTMLDivElement>(null)
  const fold = useRef(createFold(() => box.current, () => {
    const t = themeById(settingsStore.getState().theme)
    return t.tone === 'light' ? { bg: t.bg, crease: 'rgba(0,0,0,.07)', edge: 'rgba(0,0,0,.14)' } : { bg: t.bg, crease: 'rgba(255,255,255,.05)', edge: 'rgba(255,255,255,.12)' }
  }, () => matchMedia('(prefers-reduced-motion: reduce)').matches)).current
  const turn = (v: FoliateView, side: 'left' | 'right') => {
    v.renderer.removeAttribute('animated') // a tap is never a swipe: no hidden scroll animation under the page turn
    const go = () => (side === 'left' ? v.goLeft() : v.goRight())
    const style = settingsStore.getState().pageTurn
    if (style === 'scroll' || v.isFixedLayout && style !== 'glide') return go()
    // The motion follows the side you pressed (works the same for right-to-left books).
    return (style === 'fold' ? fold : glide)(side === 'right' ? 1 : -1, go)
  }
  const turnRef = useRef(turn); turnRef.current = turn

  useEffect(() => { if (!settingsStore.getState().loaded) void settingsStore.getState().load() }, [])

  useEffect(() => {
    let alive = true
    void (async () => {
      await import('../../../vendor/foliate-js/view.js')
      if (!alive || !host.current) return
      const v = document.createElement('foliate-view') as FoliateView
      host.current.append(v)
      view.current = v
      // foliate decides the format from the name, so give the Blob one.
      await v.open(new File([file], `${book.id}.${book.format}`, { type: 'application/epub+zip' }))
      if (!alive) return
      const r = v.renderer
      if (!v.isFixedLayout) {
        r.setAttribute('flow', settingsStore.getState().pageTurn === 'scroll' ? 'scrolled' : 'paginated')
        applyLayout(r, settingsStore.getState())
      }
      setLayout(v.isFixedLayout ? 'fixed' : 'reflow')
      r.setStyles?.(bookCss(settingsStore.getState()))
      v.addEventListener('relocate', (e) => {
        const d = (e as CustomEvent<Relocate>).detail
        setCfi(d.cfi); setFraction(d.fraction)
        const chapter = d.tocItem?.label?.trim()
        onProgress({ locator: d.cfi, percent: d.fraction, label: `${chapter ? `${chapter} · ` : ''}${Math.round(d.fraction * 100)}%` })
      })
      v.addEventListener('load', (e) => {
        const doc = (e as CustomEvent<{ doc: Document }>).detail.doc
        doc.addEventListener('click', (ev) => {
          if (doc.getSelection()?.toString()) return
          if ((ev.target as Element).closest?.('a')) return
          // The frame is wider than the screen (pages are columns), so measure against the reader itself.
          const frame = (doc.defaultView?.frameElement as Element | null)?.getBoundingClientRect()
          const box = host.current?.getBoundingClientRect()
          if (!frame || !box) return
          const x = (frame.left + ev.clientX - box.left) / box.width
          const rtl = (v as unknown as { book?: { dir?: string } }).book?.dir === 'rtl'
          const a = tapAction(x, rtl, undefined, 0.3)
          if (a === 'menu') toggle.current()
          else void turnRef.current(v, (a === 'forward') !== rtl ? 'right' : 'left')
        })
        doc.addEventListener('keydown', (ev) => keyNav(ev, v, (side) => turnRef.current(v, side), true)) // keys pressed inside the book's frame
        // Swipes: let foliate animate the finger-following scroll and its snap.
        let touchX = 0
        doc.addEventListener('touchstart', (ev) => { touchX = ev.touches[0]?.clientX ?? 0 }, { passive: true })
        doc.addEventListener('touchmove', (ev) => {
          if (Math.abs((ev.touches[0]?.clientX ?? touchX) - touchX) > 8) v.renderer.setAttribute('animated', '')
        }, { passive: true })
        doc.addEventListener('touchend', () => setTimeout(() => v.renderer.removeAttribute('animated'), 450), { passive: true })
        // Mouse moves inside the book's frame don't reach the window: pass the height on for edge reveal.
        doc.addEventListener('pointermove', (ev) => {
          if (ev.pointerType !== 'mouse') return // phones send fake mouse moves with every tap
          const frame = (doc.defaultView?.frameElement as Element | null)?.getBoundingClientRect()
          if (frame) revealRef.current(frame.top + ev.clientY)
        })
      })
      await v.init({ lastLocation: initial?.locator, showTextStart: !initial })
    })().catch(() => { if (alive) onError('The file may be damaged or protected. Try importing it again.') })
    return () => {
      alive = false
      const v = view.current as (FoliateView & { book?: { destroy?(): void } }) | undefined
      v?.close(); v?.book?.destroy?.(); v?.remove(); view.current = undefined
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [file])

  // Live style changes.
  useEffect(() => { view.current?.renderer?.setStyles?.(bookCss(s)) }, [s.theme, s.font, s.fontSize, s.lineHeight]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { const v = view.current; if (v && !v.isFixedLayout) applyLayout(v.renderer, s) }, [s.margins, s.columns]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const v = view.current
    if (v && !v.isFixedLayout) v.renderer.setAttribute('flow', s.pageTurn === 'scroll' ? 'scrolled' : 'paginated')
  }, [s.pageTurn])

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      const v = view.current
      if (v && !document.querySelector('[role="dialog"]')) keyNav(e, v, (side) => turnRef.current(v, side))
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [])

  useEffect(() => {
    setChromeExtras({
      tone: theme.tone,
      right: <button className="keycap icon aa" data-testid="reading-settings-button" aria-label="Reading settings" onClick={() => setSheetOpen(true)}>Aa</button>,
      bottom: <input className="scrubber" data-testid="novel-scrubber" type="range" min={0} max={1} step={0.001} value={fraction} aria-label="Position in book"
        onChange={(e) => { const f = Number(e.target.value); setFraction(f); void view.current?.goToFraction(f) }} />,
    })
  }, [theme.tone, fraction, setChromeExtras])

  return (
    <div ref={box} className={`novel ${theme.tone}`} data-testid="novel" data-cfi={cfi} data-layout={layout} style={{ background: theme.bg, color: theme.fg }}>
      <div className="novel-host" ref={host} />
      <ReadingSettings open={sheetOpen} onClose={() => setSheetOpen(false)} />
    </div>
  )
}

function keyNav(e: KeyboardEvent, _v: FoliateView, turn: (side: 'left' | 'right') => unknown, inFrame = false) {
  // Escape outside the frame is handled by the reader itself; inside the frame it never reaches it.
  if (e.key === 'Escape') { if (inFrame && !document.querySelector('[role="dialog"]')) closeReader(); return }
  if (e.key === 'ArrowLeft' || e.key === 'PageUp') void turn('left')
  else if (e.key === 'ArrowRight' || e.key === 'PageDown' || e.key === ' ') void turn('right')
  else return
  e.preventDefault()
}

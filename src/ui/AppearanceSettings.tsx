import { AnimatePresence, motion } from 'framer-motion'
import { useState } from 'react'
import type { BookTag } from '../core/tags'
import { FONTS } from '../reader/novel/fontList'
import { settingsStore, useSettings } from '../state/settings'
import { ACCENTS, APP_THEMES, CORNERS, DEFAULT_TAG_COLOURS, TYPE_SWATCHES, type AppTheme, type Corners } from './appearance'
import { TAG_LABELS } from './motion'

const TAGS: BookTag[] = ['novel', 'manga', 'webtoon', 'comic', 'document']
const CORNER_LABELS: Record<Corners, string> = { sharp: 'Sharp', soft: 'Soft', round: 'Round' }

/** Settings → Appearance: the app's own look. Follows you to your other device. */
export function AppearanceSettings() {
  const s = useSettings((x) => x)
  const set = settingsStore.getState().set
  const [openTag, setOpenTag] = useState<BookTag | null>(null)
  const tagColour = (t: BookTag) => s.tagColours[t] ?? DEFAULT_TAG_COLOURS[t]
  const setTag = (t: BookTag, c: string) => set('tagColours', { ...s.tagColours, [t]: c.toLowerCase() })
  return (
    <>
      <h3 className="group-title">Appearance</h3>
      <div className="group card look" role="group" aria-label="Appearance">
        <div className="look-row">
          <span className="look-label">Theme</span>
          <div className="theme-cards" role="radiogroup" aria-label="App theme">
            {(Object.keys(APP_THEMES) as AppTheme[]).map((id) => {
              const t = APP_THEMES[id], on = s.appTheme === id
              return (
                <button key={id} type="button" role="radio" aria-checked={on} aria-label={t.label} className={`theme-card ${on ? 'on' : ''}`} onClick={() => set('appTheme', id)}>
                  <span className="theme-mini" style={{ background: t.vars['--bg'] }} aria-hidden="true">
                    <span style={{ background: t.vars['--surface'] }} /><span style={{ background: t.vars['--surface-2'] }} />
                    <i style={{ background: s.accent }} />
                  </span>
                  <span className="theme-name">{t.label}</span>
                </button>
              )
            })}
          </div>
        </div>

        <div className="look-row">
          <span className="look-label">Accent</span>
          <div className="swatch-row" role="radiogroup" aria-label="Accent colour">
            {ACCENTS.map((a) => (
              <button key={a.hex} type="button" role="radio" aria-checked={s.accent === a.hex} aria-label={a.label} title={a.label}
                className={`dot-swatch ${s.accent === a.hex ? 'on' : ''}`} style={{ background: a.hex }} onClick={() => set('accent', a.hex)} />
            ))}
          </div>
        </div>

        <div className="look-row column">
          <span className="look-label">Type colours</span>
          <div className="type-colours">
            {TAGS.map((t) => (
              <div key={t} className="type-colour">
                <button type="button" className="type-colour-head" aria-expanded={openTag === t} aria-label={`${TAG_LABELS[t]} colour`} onClick={() => setOpenTag((o) => (o === t ? null : t))}>
                  <span className="tag-dot big" style={{ background: tagColour(t) }} aria-hidden="true" />
                  <span>{TAG_LABELS[t]}</span>
                  <svg className={`chev ${openTag === t ? 'open' : ''}`} viewBox="0 0 12 12" width="12" height="12" aria-hidden="true"><path d="M3 4.5l3 3 3-3" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" /></svg>
                </button>
                <AnimatePresence initial={false}>
                  {openTag === t && (
                    <motion.div className="type-colour-body" initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.16 }}>
                      <div className="swatch-row wrap" role="radiogroup" aria-label={`${TAG_LABELS[t]} colour`}>
                        {TYPE_SWATCHES.map((c) => (
                          <button key={c} type="button" role="radio" aria-checked={tagColour(t) === c} aria-label={c}
                            className={`dot-swatch small ${tagColour(t) === c ? 'on' : ''}`} style={{ background: c }} onClick={() => setTag(t, c)} />
                        ))}
                        <label className={`dot-swatch small custom ${TYPE_SWATCHES.includes(tagColour(t)) ? '' : 'on'}`} title="Custom colour" style={TYPE_SWATCHES.includes(tagColour(t)) ? undefined : { background: tagColour(t) }}>
                          <input type="color" aria-label={`Custom ${TAG_LABELS[t]} colour`} value={tagColour(t)} onChange={(e) => setTag(t, e.target.value)} />
                          <svg viewBox="0 0 12 12" width="12" height="12" aria-hidden="true"><path d="M6 2v8M2 6h8" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" /></svg>
                        </label>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            ))}
            <button type="button" className="link left" onClick={() => set('tagColours', { ...DEFAULT_TAG_COLOURS })}>Reset type colours</button>
          </div>
        </div>

        <div className="look-row">
          <span className="look-label">Corners</span>
          <div className="segmented" role="radiogroup" aria-label="Corners">
            {(Object.keys(CORNERS) as Corners[]).map((c) => (
              <button key={c} type="button" role="radio" aria-checked={s.corners === c} className={s.corners === c ? 'on' : ''} onClick={() => set('corners', c)}>{CORNER_LABELS[c]}</button>
            ))}
          </div>
        </div>

        <div className="look-row column">
          <span className="look-label">Title font</span>
          <div className="font-row" role="radiogroup" aria-label="Title font">
            {FONTS.filter((f) => f.kind !== 'book').map((f) => (
              <button key={f.id} type="button" role="radio" aria-checked={s.titleFont === f.id} className={`font-chip ${s.titleFont === f.id ? 'on' : ''}`}
                style={{ fontFamily: f.family }} onClick={() => set('titleFont', f.id)}>{f.name}</button>
            ))}
          </div>
        </div>
      </div>
    </>
  )
}

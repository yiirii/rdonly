import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { useEffect, useState } from 'react'
import type { SeriesSuggestion } from '../../library/suggestSeries'
import type { BookRecord } from '../../library/types'
import { PlaceholderCover } from '../PlaceholderCover'
import { TAG_COLOURS } from '../motion'
import type { BookTag } from '../../core/tags'
import { commonTag, SERIES_TYPES } from './typeOptions'

const KEY = 'rdonly.seriesDismissed'
export function dismissedSeries(): Set<string> { try { return new Set(JSON.parse(localStorage.getItem(KEY) ?? '[]')) } catch { return new Set() } }
export function dismissSeries(key: string) { try { const all = [...dismissedSeries(), key].slice(-300); localStorage.setItem(KEY, JSON.stringify(all)) } catch { /* ignore */ } }

/**
 * After an import: "These look like one series. Group them?" One suggestion at a time; nothing changes until you say Group.
 * Floats at the bottom so the library stays usable behind it.
 */
export function SeriesSuggest({ queue, books, onGroup, onSkip }: {
  queue: SeriesSuggestion[]; books: Map<string, BookRecord>
  onGroup(s: SeriesSuggestion, name: string, tag: BookTag): void; onSkip(s: SeriesSuggestion): void
}) {
  const reduce = useReducedMotion()
  const s = queue[0]
  const [name, setName] = useState(s?.name ?? '')
  const [tag, setTag] = useState<BookTag>('comic')
  useEffect(() => {
    setName(s?.name ?? '')
    if (s) setTag(commonTag(s.books.map((b) => books.get(b.id)?.tag).filter(Boolean) as BookTag[]))
  }, [s?.key, s?.name]) // eslint-disable-line react-hooks/exhaustive-deps
  const covers = s ? s.books.slice(0, 3).map((b) => books.get(b.id)).filter(Boolean) as BookRecord[] : []
  const vols = s ? s.books.map((b) => (Number.isInteger(b.volume) ? b.volume : b.volume.toFixed(1))).join(', ') : ''
  return (
    <AnimatePresence mode="wait">
      {s && (
        <motion.section key={s.key} role="dialog" aria-label="Group into a series?" className="suggest card"
          initial={reduce ? { opacity: 0 } : { opacity: 0, y: 40, scale: 0.96 }} animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={reduce ? { opacity: 0 } : { opacity: 0, y: 30, scale: 0.96 }} transition={{ type: 'spring', stiffness: 420, damping: 30 }}>
          <div className="suggest-stack" aria-hidden="true">
            {covers.map((b, i) => (
              <motion.div key={b.id} className="suggest-cover" style={{ zIndex: 3 - i }}
                initial={reduce ? false : { rotate: 0, x: 0 }} animate={{ rotate: (i - (covers.length - 1) / 2) * 8, x: (i - (covers.length - 1) / 2) * 9 }}
                transition={{ type: 'spring', stiffness: 300, damping: 18, delay: 0.12 + i * 0.05 }}>
                {b.coverThumb ? <img src={b.coverThumb} alt="" /> : <PlaceholderCover title={b.title} tag={b.tag} />}
              </motion.div>
            ))}
          </div>
          <form className="suggest-body" onSubmit={(e) => { e.preventDefault(); if (name.trim()) onGroup(s, name.trim(), tag) }}>
            <p className="suggest-q">
              {s.joins ? <>Add {s.books.length} {s.books.length === 1 ? 'book' : 'books'} to your series?</> : <>These {s.books.length} books look like one series.</>}
              <span className="dim"> Volumes {vols}.</span>
            </p>
            <label className="field">Series name<input value={name} onChange={(e) => setName(e.target.value)} readOnly={s.joins} /></label>
            <div className="type-row" role="radiogroup" aria-label="Type">
              {SERIES_TYPES.map((t) => (
                <button key={t.tag} type="button" role="radio" aria-checked={tag === t.tag} className={`chip ${tag === t.tag ? 'on' : ''}`} onClick={() => setTag(t.tag)}>
                  <span className="chip-dot" style={{ background: TAG_COLOURS[t.tag] }} aria-hidden="true" />{t.label}
                </button>
              ))}
            </div>
            <div className="suggest-actions">
              <button type="submit" className="keycap primary" disabled={!name.trim()}>Group</button>
              <button type="button" className="keycap" onClick={() => onSkip(s)}>Not now</button>
              {queue.length > 1 && <span className="dim suggest-more">{queue.length - 1} more after this</span>}
            </div>
          </form>
        </motion.section>
      )}
    </AnimatePresence>
  )
}

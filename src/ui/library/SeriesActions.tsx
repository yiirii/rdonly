import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { useEffect, useState } from 'react'
import { bookStatus } from '../../library/query'
import type { BookRecord } from '../../library/types'
import { libraryStore, useLibrary } from '../../state/library'
import { CollectionPicker } from '../BookActions'
import { PlaceholderCover } from '../PlaceholderCover'
import { sheet, TAG_COLOURS } from '../motion'
import { commonTag, SERIES_TYPES } from './typeOptions'

export interface SeriesTarget { name: string; books: BookRecord[] }
type View = 'menu' | 'rename' | 'collections' | 'confirm' | 'type'

/** Right-click (or press and hold) a series folder: everything you can do to all its volumes at once. */
export function SeriesActions({ series, onClose }: { series: SeriesTarget | null; onClose(): void }) {
  const reduce = useReducedMotion()
  const [view, setView] = useState<View>('menu')
  const [name, setName] = useState('')
  const progress = useLibrary((s) => s.progress)
  useEffect(() => { if (series) { setView('menu'); setName(series.name) } }, [series])
  useEffect(() => {
    if (!series) return
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', key); return () => window.removeEventListener('keydown', key)
  }, [series, onClose])
  const lib = libraryStore().getState()
  const ids = series?.books.map((b) => b.id) ?? []
  const allFinished = !!series && series.books.every((b) => bookStatus(b, progress.find((p) => p.id === b.id && !p.deleted)) === 'finished')
  const n = series?.books.length ?? 0
  const first = series?.books[0]

  return (
    <AnimatePresence>
      {series && first && (
        <motion.div className="scrim" onClick={onClose} initial={{ opacity: 0 }} animate={{ opacity: 1, pointerEvents: 'auto' }} exit={{ opacity: 0, pointerEvents: 'none' }}>
          <motion.section role="dialog" aria-modal="true" aria-label={series.name} className="sheet card actions-sheet" data-testid="series-actions"
            onClick={(e) => e.stopPropagation()}
            initial={reduce ? { opacity: 0 } : { y: '100%' }} animate={reduce ? { opacity: 1 } : { y: 0 }} exit={reduce ? { opacity: 0 } : { y: '100%' }} transition={sheet}>
            <div className="sheet-grip" aria-hidden="true" />
            <header className="actions-head">
              <div className="actions-cover">{first.coverThumb ? <img src={first.coverThumb} alt="" /> : <PlaceholderCover title={first.title} tag={first.tag} />}</div>
              <div><h2>{series.name}</h2><p className="dim">Series · {n} books</p></div>
            </header>

            {view === 'menu' && (
              <div className="action-list">
                <button className="action" onClick={() => setView('rename')}>Rename series</button>
                <button className="action" onClick={() => setView('collections')}>Add to collection…</button>
                <button className="action" onClick={() => setView('type')}>Change type<span className="dim">{SERIES_TYPES.find((t) => t.tag === commonTag(series.books.map((b) => b.tag)))?.label}</span></button>
                <button className="action" onClick={async () => { await lib.updateMany(ids.map((id) => ({ id, patch: { finished: !allFinished } }))); onClose() }}>
                  {allFinished ? 'Mark all as not finished' : 'Mark all as finished'}
                </button>
                <button className="action" onClick={async () => { await lib.updateMany(ids.map((id) => ({ id, patch: { series: '', volume: undefined } }))); onClose() }}>
                  Ungroup<span className="dim">keep the books, drop the folder</span>
                </button>
                <button className="action danger" onClick={() => setView('confirm')}>Delete series</button>
              </div>
            )}

            {view === 'rename' && (
              <form className="edit-form" onSubmit={async (e) => {
                e.preventDefault(); if (!name.trim()) return
                await lib.updateMany(ids.map((id) => ({ id, patch: { series: name.trim() } }))); onClose()
              }}>
                <label className="field">Series name<input autoFocus value={name} onChange={(e) => setName(e.target.value)} /></label>
                <div className="confirm-row">
                  <button type="button" className="keycap" onClick={() => setView('menu')}>Cancel</button>
                  <button type="submit" className="keycap primary" disabled={!name.trim()}>Save</button>
                </div>
              </form>
            )}

            {view === 'type' && (
              <div className="action-list" role="radiogroup" aria-label="Type">
                {SERIES_TYPES.map((t) => {
                  const on = series.books.every((b) => b.tag === t.tag)
                  return (
                    <button key={t.tag} role="radio" aria-checked={on} className={`action ${on ? 'on' : ''}`}
                      onClick={async () => { await lib.updateMany(ids.map((id) => ({ id, patch: { tag: t.tag } }))); onClose() }}>
                      <span className="tag-dot big" style={{ background: TAG_COLOURS[t.tag] }} aria-hidden="true" />{t.label}
                    </button>
                  )
                })}
              </div>
            )}

            {view === 'collections' && <CollectionPicker bookIds={ids} onDone={onClose} />}

            {view === 'confirm' && (
              <div className="confirm">
                <h3>Delete all of {series.name}?</h3>
                <p className="dim">This removes {n} books and your place in each.</p>
                <div className="confirm-row">
                  <button className="keycap" onClick={() => setView('menu')}>Cancel</button>
                  <button className="keycap danger" onClick={async () => { await lib.removeMany(ids); onClose() }}>Delete {n} books</button>
                </div>
              </div>
            )}
          </motion.section>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

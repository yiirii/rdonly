import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { useEffect } from 'react'
import type { BookmarkRecord } from '../library/bookmarks'
import { sheet } from '../ui/motion'

const when = (t: number) => {
  const d = Math.round((Date.now() - t) / 86_400_000)
  return d < 1 ? 'today' : d === 1 ? 'yesterday' : d < 7 ? `${d} days ago` : new Date(t).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })
}

/** The book's bookmarks in reading order: tap to go there, × to remove. */
export function BookmarksPanel({ open, list, onClose, onGo, onDelete }: {
  open: boolean; list: BookmarkRecord[]; onClose(): void; onGo(b: BookmarkRecord): void; onDelete(b: BookmarkRecord): void
}) {
  const reduce = useReducedMotion()
  useEffect(() => {
    if (!open) return
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopImmediatePropagation(); onClose() } }
    window.addEventListener('keydown', k, true); return () => window.removeEventListener('keydown', k, true)
  }, [open, onClose])
  return (
    <AnimatePresence>
      {open && (
        <motion.div className="scrim light" onClick={onClose} initial={{ opacity: 0 }} animate={{ opacity: 1, pointerEvents: 'auto' }} exit={{ opacity: 0, pointerEvents: 'none' }}>
          <motion.section role="dialog" aria-modal="true" aria-label="Bookmarks" className="sheet card reading-sheet bookmarks-sheet" onClick={(e) => e.stopPropagation()}
            initial={reduce ? { opacity: 0 } : { y: '100%' }} animate={reduce ? { opacity: 1 } : { y: 0 }} exit={reduce ? { opacity: 0 } : { y: '100%' }} transition={sheet}>
            <div className="sheet-grip" aria-hidden="true" />
            <header className="sheet-head"><h2>Bookmarks</h2><button className="keycap" onClick={onClose}>Done</button></header>
            {list.length === 0 ? (
              <p className="dim bm-empty">No bookmarks yet. Tap the ribbon at the top (or press B) to mark the page you’re on.</p>
            ) : (
              <ul className="bm-list">
                <AnimatePresence initial={false}>
                  {list.map((b) => (
                    <motion.li key={b.id} layout={!reduce} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, x: reduce ? 0 : 40 }} transition={{ duration: 0.18 }}>
                      <button type="button" className="bm-go" aria-label={`Go to ${b.label}`} onClick={() => onGo(b)}>
                        <svg className="bm-ribbon" viewBox="0 0 12 16" width="12" height="16" aria-hidden="true"><path d="M1.5 1.5h9v13l-4.5-3.4-4.5 3.4z" fill="currentColor" /></svg>
                        <span className="bm-text"><strong>{b.label}</strong><span className="dim">{Math.round(b.percent * 100)}% · {when(b.createdAt)}</span></span>
                        <span className="bm-bar" aria-hidden="true"><i style={{ transform: `scaleX(${b.percent})` }} /></span>
                      </button>
                      <button type="button" className="bm-del" aria-label={`Delete bookmark at ${b.label}`} onClick={() => onDelete(b)}>
                        <svg viewBox="0 0 12 12" width="12" height="12" aria-hidden="true"><path d="M3 3l6 6M9 3l-6 6" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" /></svg>
                      </button>
                    </motion.li>
                  ))}
                </AnimatePresence>
              </ul>
            )}
          </motion.section>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

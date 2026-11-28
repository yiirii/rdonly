import { motion, useReducedMotion } from 'framer-motion'
import { useRef } from 'react'
import type { BookRecord } from '../library/types'
import { openSeries } from '../state/route'
import { useOnScreen } from './onScreen'
import { usePlayful } from './motionLevel'
import { PlaceholderCover } from './PlaceholderCover'
import { settle, TAG_COLOURS, TAG_LABELS } from './motion'

const Cover = ({ book }: { book: BookRecord }) =>
  book.coverThumb ? <img src={book.coverThumb} alt="" draggable={false} /> : <PlaceholderCover title={book.title} tag={book.tag} />

/**
 * A series folder: the first volume in front, the next two peeking above it, smaller and dimmer, like a neat pile.
 * Arrives like a book (drops in with a tilt); on hover the pile fans up. Right-click / press-and-hold opens its menu.
 */
export function SeriesCard({ name, seriesKey, books, index, cols, onActions }: {
  name: string; seriesKey: string; books: BookRecord[]; index: number; cols?: number
  onActions?(s: { name: string; books: BookRecord[] }): void
}) {
  const reduce = useReducedMotion()
  const playful = usePlayful()
  const behind = books.slice(1, 3)
  const ref = useRef<HTMLButtonElement>(null)
  const { quiet, visibleNow } = useOnScreen(ref) // off-screen folders skip their entrance and exit
  const press = useRef<{ timer: ReturnType<typeof setTimeout>; fired: boolean; x: number; y: number } | null>(null)
  const cancel = () => { if (press.current) clearTimeout(press.current.timer) }
  const tilt = index % 2 ? 4 : -4
  return (
    <motion.button ref={ref} type="button" layout={!reduce} layoutDependency={`${cols}:${index}`} className="book series" data-testid="series-card"
      aria-label={`Open series ${name}, ${books.length} books`}
      initial={reduce ? { opacity: 0 } : { opacity: 0, y: -18, rotate: playful ? tilt : 0, scale: 0.94 }} animate="in" exit="leave"
      whileHover={reduce ? undefined : 'fan'} whileFocus={reduce ? undefined : 'fan'}
      variants={{
        in: () => ({ opacity: 1, y: 0, rotate: 0, scale: 1, transition: quiet.current ? { duration: 0 } : { ...settle, delay: Math.min(index, 12) * 0.035 } }),
        fan: { opacity: 1, y: 0, rotate: 0, scale: 1 },
        leave: () => (visibleNow() ? { opacity: 0, scale: 0.15, rotate: 12, transition: { duration: 0.2, ease: [0.4, 0, 1, 1] } } : { opacity: 0, transition: { duration: 0 } }),
      }}
      onPointerDown={(e) => {
        if (e.button !== 0 || !onActions) return
        const p = { fired: false, x: e.clientX, y: e.clientY, timer: setTimeout(() => { p.fired = true; navigator.vibrate?.(10); onActions({ name, books }) }, 450) }
        press.current = p
      }}
      onPointerMove={(e) => { const p = press.current; if (p && Math.hypot(e.clientX - p.x, e.clientY - p.y) > 10) cancel() }}
      onPointerUp={cancel} onPointerCancel={cancel} onPointerLeave={cancel}
      onContextMenu={(e) => { e.preventDefault(); cancel(); if (!press.current?.fired) onActions?.({ name, books }) }}
      onClick={() => { if (press.current?.fired) { press.current = null; return } openSeries(seriesKey) }}>
      <div className="stack">
        {behind.map((b, i) => {
          const depth = i + 1 // 1 = just behind the front, 2 = furthest back
          const side = depth === 1 ? 1 : -1
          return (
            <motion.div key={b.id} className={`book-cover stacked d${depth}`} aria-hidden="true" style={{ zIndex: 3 - depth }}
              variants={{
                // Lifted by a share of the cover's height, so each one peeks ~3% of a cover above the one in front at any size.
                in: { y: `${-depth * 10}%`, scale: 1 - depth * 0.07, rotate: 0 },
                fan: { y: `${-depth * 14}%`, scale: 1 - depth * 0.06, rotate: side * depth * 3.5 },
              }}
              transition={{ type: 'spring', stiffness: 380, damping: 22 }}>
              <Cover book={b} />
            </motion.div>
          )
        })}
        <motion.div className="book-cover front" variants={{ in: { y: 0 }, fan: { y: -3 } }} transition={{ type: 'spring', stiffness: 380, damping: 24 }}>
          <Cover book={books[0]} />
          <span className="stack-count" aria-hidden="true">
            <svg viewBox="0 0 16 16" width="11" height="11"><rect x="2" y="6" width="9" height="8" rx="1.5" fill="currentColor" /><rect x="5" y="2" width="9" height="8" rx="1.5" fill="none" stroke="currentColor" strokeWidth="1.6" /></svg>
            {books.length}
          </span>
        </motion.div>
      </div>
      <div className="book-meta">
        <span className="book-title">{name}</span>
        <span className="book-sub">
          <span className="tag-dot" style={{ background: TAG_COLOURS[books[0].tag] }} aria-hidden="true" />
          <span className="tag-name">{TAG_LABELS[books[0].tag]}</span>
          <span className="author">{books.length} volumes</span>
        </span>
      </div>
    </motion.button>
  )
}

import { useSettings } from '../state/settings'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { useCallback, useEffect, useMemo, useRef, useState, type ComponentType } from 'react'
import type { BookRecord } from '../library/types'
import { closeReader } from '../state/route'
import { registerFlush } from '../state/flush'
import { createProgressSaver, loadProgress, type ProgressRecord } from '../state/progress'
import { getRecordStore } from '../storage/select'
import { getFileStore } from '../storage/files'
import { ImportButton } from '../ui/ImportButton'
import { PlaceholderCover } from '../ui/PlaceholderCover'
import { libraryStore } from '../state/library'
import { addBookmark, bookmarksFor, isBookmarked, onBookmarksChanged, removeBookmark, type BookmarkRecord, type Place } from '../library/bookmarks'
import { BookmarksPanel } from './BookmarksPanel'
import { summarize } from '../state/library'
import { modeFor, type ReaderModeName } from './modes'
import { takeOpenOrigin } from './openOrigin'
import { ReaderChrome } from './ReaderChrome'
import { ModeMenu } from './ModeMenu'
import { COMIC_FORMATS } from '../core/formats'
import type { ChromeControl, ReaderModeProps } from './types'

type Load = { state: 'loading' } | { state: 'gone' } | { state: 'missing'; book: BookRecord }
  | { state: 'ready'; book: BookRecord; file: Blob; initial?: ProgressRecord }

/** Mode components register here as their tasks land; until then a plain page explains what's coming. */
export const MODE_COMPONENTS: Partial<Record<ReaderModeName, ComponentType<ReaderModeProps>>> = {}

const EDGE_TOP = 90, EDGE_BOTTOM = 110

function useChrome(): ChromeControl {
  const [visible, setVisible] = useState(true)
  const timer = useRef<ReturnType<typeof setTimeout>>()
  const held = useRef(false)
  const arm = useCallback(() => {
    clearTimeout(timer.current)
    timer.current = setTimeout(() => { if (!held.current) setVisible(false) }, 3000)
  }, [])
  useEffect(() => { arm(); return () => clearTimeout(timer.current) }, [arm])
  const show = useCallback(() => { setVisible(true); arm() }, [arm])
  return useMemo(() => ({
    visible,
    toggle: () => { held.current = false; setVisible((v) => { if (!v) arm(); return !v }) },
    hide: () => { held.current = false; setVisible(false) },
    poke: () => { if (visible) arm() },
    reveal: (y: number) => { if (y < EDGE_TOP || y > window.innerHeight - EDGE_BOTTOM) show() },
    hold: (on: boolean) => { held.current = on; if (!on) arm() },
  }), [visible, arm, show])
}

export function ReaderScreen({ bookId }: { bookId: string }) {
  const [load, setLoad] = useState<Load>({ state: 'loading' })
  const [origin] = useState(takeOpenOrigin)
  const reduce = useReducedMotion()
  const chrome = useChrome()
  const records = getRecordStore()
  const saver = useMemo(() => createProgressSaver(records, bookId), [records, bookId])
  const [label, setLabel] = useState('')
  const [modeError, setModeError] = useState<string | null>(null)
  const [extras, setChromeExtras] = useState<{ right?: React.ReactNode; bottom?: React.ReactNode; tone?: 'light' | 'dark' }>({})

  useEffect(() => {
    let alive = true
    void (async () => {
      const book = await records.get<BookRecord>('books', bookId)
      if (!alive) return
      if (!book || book.deleted) { setLoad({ state: 'gone' }); return }
      const [file, initial] = await Promise.all([getFileStore().getBlob(bookId), loadProgress(records, bookId)])
      if (!alive) return
      setLoad(file ? { state: 'ready', book, file, initial: initial?.deleted ? undefined : initial } : { state: 'missing', book })
    })()
    return () => { alive = false }
  }, [bookId, records])

  // Save on the way out, however the reader is left.
  useEffect(() => {
    const unregister = registerFlush(() => saver.flush())
    const hide = () => { if (document.visibilityState === 'hidden') void saver.flush() }
    const leave = () => void saver.flush()
    document.addEventListener('visibilitychange', hide)
    window.addEventListener('pagehide', leave)
    window.addEventListener('beforeunload', leave)
    return () => {
      document.removeEventListener('visibilitychange', hide)
      window.removeEventListener('pagehide', leave)
      window.removeEventListener('beforeunload', leave)
      unregister()
      // Refresh the library once the last position is saved, so status and the Continue card are current.
      void saver.flush().then(() => libraryStore().getState().load())
    }
  }, [saver])

  // Mouse near the top or bottom edge brings the bars back (laptop).
  const reveal = useRef(chrome.reveal); reveal.current = chrome.reveal
  useEffect(() => {
    const move = (e: PointerEvent) => { if (e.pointerType === 'mouse') reveal.current(e.clientY) }
    window.addEventListener('pointermove', move)
    return () => window.removeEventListener('pointermove', move)
  }, [])

  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape' && !document.querySelector('[role="dialog"]')) closeReader() }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [])

  const book = load.state === 'ready' || load.state === 'missing' ? load.book : undefined
  const mode = book ? modeFor(book) : 'novel'
  const onProgress = useCallback((p: { locator: string; percent: number; label?: string }) => {
    saver.update({ locator: p.locator, percent: p.percent, mode })
    setLabel(p.label ?? `${Math.round(p.percent * 100)}%`)
    setPercent(p.percent)
    setPlace({ locator: p.locator, percent: p.percent, label: p.label })
  }, [saver, mode])
  // Bookmarks: the ribbon marks the place you're on; the list jumps back (the mode reopens at that place).
  const [place, setPlace] = useState<Place | null>(null)
  const [marks, setMarks] = useState<BookmarkRecord[]>([])
  const [marksOpen, setMarksOpen] = useState(false)
  const [jump, setJump] = useState<{ n: number; at: Place } | null>(null)
  const refreshMarks = useCallback(() => { void bookmarksFor(records, bookId).then(setMarks) }, [records, bookId])
  useEffect(() => { refreshMarks(); return onBookmarksChanged(refreshMarks) }, [refreshMarks])
  const here = place ? isBookmarked(marks, place) : undefined
  const toggleMark = useCallback(async () => {
    if (!place) return
    const hit = isBookmarked(marks, place)
    if (hit) await removeBookmark(records, hit.id); else await addBookmark(records, bookId, place)
    refreshMarks()
  }, [place, marks, records, bookId, refreshMarks])
  const toggleRef = useRef(toggleMark); toggleRef.current = toggleMark
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if ((e.key === 'b' || e.key === 'B') && !e.ctrlKey && !e.metaKey && !e.altKey && !(e.target as Element)?.closest?.('input,textarea,[contenteditable]') && !document.querySelector('[role="dialog"]')) { e.preventDefault(); void toggleRef.current() }
    }
    window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k)
  }, [])
  const [percent, setPercent] = useState(0)
  const dim = useSettings((x) => x.dim)
  const info = useSettings((x) => x.readingInfo)

  // Grow out of the tapped cover.
  const vw = typeof window !== 'undefined' ? window.innerWidth : 390
  const vh = typeof window !== 'undefined' ? window.innerHeight : 844
  const target = { w: Math.min(240, vw * 0.55), h: Math.min(360, vw * 0.55 * 1.5) }
  const from = origin && !reduce
    ? { x: origin.left + origin.width / 2 - vw / 2, y: origin.top + origin.height / 2 - vh / 2, scale: origin.width / target.w }
    : { x: 0, y: 0, scale: 0.92 }

  const Mode = MODE_COMPONENTS[mode]
  const known = book ?? libraryStore().getState().all.find((b) => b.id === bookId)
  const [coverOut, setCoverOut] = useState(false)
  useEffect(() => {
    if (load.state === 'loading') return
    const t = setTimeout(() => setCoverOut(true), origin && !reduce ? 380 : 0)
    return () => clearTimeout(t)
  }, [load.state, origin, reduce])

  return (
    <motion.div className="reader" data-testid="reader" data-mode={mode}
      initial={{ opacity: origin && !reduce ? 1 : 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.18 }}>
      <motion.div className="reader-backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.25 }} />

      {load.state === 'ready' && Mode && (
        <motion.div className="reader-stage" style={modeError ? { visibility: 'hidden' } : undefined} initial={{ opacity: 0 }} animate={{ opacity: coverOut ? 1 : 0 }} transition={{ duration: 0.22 }}>
          <Mode key={`${mode}:${jump?.n ?? 0}`} book={load.book} file={load.file}
            initial={jump ? ({ id: bookId, updatedAt: 0, locator: jump.at.locator, percent: jump.at.percent, mode } as ProgressRecord) : load.initial} onProgress={onProgress} chrome={chrome} setChromeExtras={setChromeExtras} onError={setModeError} />
        </motion.div>
      )}
      {/* Dimmer: a flat dark veil over the page (the controls stay bright) */}
      <div className="dimmer" data-testid="dimmer" aria-hidden="true" style={{ opacity: dim }} />
      <AnimatePresence>
        {load.state === 'ready' && !modeError && info !== 'none' && !chrome.visible && (
          <motion.div className="reading-info" data-testid="reading-info" aria-hidden="true" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }}>
            <span className="ri-bar"><i style={{ transform: `scaleX(${percent})` }} /></span>
            {info === 'page' && <span className="ri-label">{label}</span>}
          </motion.div>
        )}
      </AnimatePresence>
      {modeError && (
        <div className="reader-note error-note" data-testid="reader-error">
          <h2>This book couldn’t be opened</h2>
          <p>{modeError}</p>
          <button className="keycap" onClick={closeReader}>Back to library</button>
        </div>
      )}
      {load.state === 'ready' && !Mode && coverOut && (
        <div className="reader-note"><p>This reading mode arrives later in v0.2.</p></div>
      )}
      {load.state === 'missing' && coverOut && <MissingFile book={load.book} />}
      {load.state === 'gone' && (
        <div className="reader-note" data-testid="reader-missing">
          <h2>This book was deleted</h2>
          <button className="keycap" onClick={closeReader}>Back to library</button>
        </div>
      )}

      <AnimatePresence>
        {!coverOut && known && (
          <motion.div key="cover" className="reader-cover" style={{ width: target.w, height: target.h }}
            initial={{ ...from }} animate={{ x: 0, y: 0, scale: 1 }} exit={{ opacity: 0, scale: 1.04, transition: { duration: 0.2 } }}
            transition={{ type: 'spring', stiffness: 260, damping: 28 }}>
            {known.coverThumb ? <img src={known.coverThumb} alt="" /> : <PlaceholderCover title={known.title} tag={known.tag} />}
          </motion.div>
        )}
      </AnimatePresence>

      <ReaderChrome visible={chrome.visible || load.state !== 'ready' || !!modeError} title={known?.title ?? ''} onBack={closeReader} tone={extras.tone ?? 'dark'} onInteract={chrome.poke} onHold={chrome.hold}
        right={<>{load.state === 'ready' && COMIC_FORMATS.includes(load.book.format) && (
          <ModeMenu mode={mode} onChange={async (m) => {
            const b = await libraryStore().getState().update(load.book.id, { modeOverride: m })
            await saver.flush()
            const initial = await loadProgress(records, bookId)
            setLoad({ ...load, book: b, initial: initial ?? undefined })
          }} />
        )}{load.state === 'ready' && !modeError && <>
          <motion.button type="button" className={`keycap icon bm-toggle ${here ? 'on' : ''}`} data-testid="bookmark-toggle" aria-pressed={!!here}
            aria-label={here ? 'Remove bookmark' : 'Add bookmark'} onClick={() => void toggleMark()}
            whileTap={{ scale: 0.88 }}>
            <motion.svg viewBox="0 0 12 16" width="13" height="17" aria-hidden="true" animate={here ? { y: [0, 3, 0], scaleY: [1, 1.18, 1] } : { y: 0, scaleY: 1 }} transition={{ duration: 0.35 }} style={{ originY: 0 }}>
              <path d="M1.5 1.5h9v13l-4.5-3.4-4.5 3.4z" fill={here ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
            </motion.svg>
          </motion.button>
          <button type="button" className="keycap icon" aria-label="Bookmarks" onClick={() => { refreshMarks(); setMarksOpen(true); chrome.hold(true) }}>
            <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d="M5 4h8M5 8h8M5 12h8" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" /><circle cx="2.4" cy="4" r="1" fill="currentColor" /><circle cx="2.4" cy="8" r="1" fill="currentColor" /><circle cx="2.4" cy="12" r="1" fill="currentColor" /></svg>
          </button>
        </>}{extras.right}</>}
        bottom={load.state === 'ready' ? <>{extras.bottom}<span className="reader-progress" data-testid="reader-progress">{label}</span></> : undefined} />
      <BookmarksPanel open={marksOpen} list={marks} onClose={() => { setMarksOpen(false); chrome.hold(false) }}
        onGo={(b) => { setMarksOpen(false); chrome.hold(false); void saver.flush(); setJump((j) => ({ n: (j?.n ?? 0) + 1, at: { locator: b.locator, percent: b.percent, label: b.label } })) }}
        onDelete={async (b) => { await removeBookmark(records, b.id); refreshMarks() }} />
    </motion.div>
  )
}

function MissingFile({ book }: { book: BookRecord }) {
  const [msg, setMsg] = useState<string | null>(null)
  const onFiles = async (files: File[]) => {
    const res = await libraryStore().getState().import(files)
    if (res.some((r) => r.bookId === book.id && (r.status === 'relinked' || r.status === 'added'))) location.reload()
    else setMsg(`That file isn’t this book. ${summarize(res)}`)
  }
  return (
    <div className="reader-note missing" data-testid="reader-missing">
      <h2>File missing on this device</h2>
      <p>Your place and details for <em>{book.title}</em> are safe. Import the same file again to read it.</p>
      <ImportButton onFiles={onFiles} busy={false} label="Import file" />
      {msg && <p className="dim">{msg}</p>}
    </div>
  )
}

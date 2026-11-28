import { promises as fs } from 'node:fs'
import { join } from 'node:path'
import type { BaseRecord, FileStore, RecordStore } from '../src/storage/types'

const SAFE = /^[a-zA-Z0-9_-]+$/
const check = (kind: string, v: string) => { if (!SAFE.test(v)) throw new Error(`Invalid ${kind}: ${v}`) }

/** Records as a snapshot + change log per collection; books as files. */
export function createDiskStorage(root: string): { records: RecordStore; files: Omit<FileStore, 'getBlob'>; idle(): Promise<void>; filePath(id: string): Promise<string | undefined> } {
  const recDir = join(root, 'records')
  const bookDir = join(root, 'books')
  const cache = new Map<string, Promise<Map<string, BaseRecord>>>()
  const queue = new Map<string, Promise<void>>()

  /**
   * Each collection is a snapshot (`{col}.json`) plus a log of changes since (`{col}.log`, one JSON record per line).
   * A save appends one line, so it costs the same however big the library is. Now and then the log is folded
   * into a fresh snapshot (temp + rename). A half-written last line (power cut) is skipped on load.
   */
  const logLines = new Map<string, number>()
  const COMPACT_LINES = 200, COMPACT_BYTES = 8 * 1024 * 1024
  const logBytes = new Map<string, number>()
  /** The log ends mid-line (a power cut during a save): the next change starts on a fresh line. */
  const torn = new Set<string>()
  const load = (col: string) => {
    check('collection', col)
    if (!cache.has(col)) cache.set(col, (async () => {
      const m = new Map<string, BaseRecord>()
      try {
        for (const r of JSON.parse(await fs.readFile(join(recDir, `${col}.json`), 'utf8')) as BaseRecord[]) m.set(r.id, r)
      } catch (e) { if ((e as NodeJS.ErrnoException).code !== 'ENOENT') throw e }
      try {
        const text = await fs.readFile(join(recDir, `${col}.log`), 'utf8')
        let n = 0
        for (const line of text.split('\n')) {
          if (!line) continue
          try { const r = JSON.parse(line) as BaseRecord; if (r && typeof r.id === 'string') { m.set(r.id, r); n++ } } catch { /* torn last line */ }
        }
        logLines.set(col, n); logBytes.set(col, Buffer.byteLength(text))
        if (text && !text.endsWith('\n')) torn.add(col)
      } catch (e) { if ((e as NodeJS.ErrnoException).code !== 'ENOENT') throw e }
      return m
    })())
    return cache.get(col)!
  }
  const atomicWrite = async (file: string, data: string) => {
    try { await fs.writeFile(`${file}.tmp`, data); await fs.rename(`${file}.tmp`, file) } catch (e) {
      await fs.rm(`${file}.tmp`, { force: true, recursive: true }).catch(() => {}); throw e
    }
  }
  async function compact(col: string, m: Map<string, BaseRecord>) {
    await atomicWrite(join(recDir, `${col}.json`), JSON.stringify([...m.values()]))
    // If this fails the old log just replays onto the new snapshot again: same result.
    await atomicWrite(join(recDir, `${col}.log`), '').catch(() => {})
    logLines.set(col, 0); logBytes.set(col, 0); torn.delete(col)
  }
  /** One change at a time per collection; the in-memory copy changes only after the line is on disk. */
  const mutate = (col: string, make: (m: Map<string, BaseRecord>) => BaseRecord) => {
    const next = (queue.get(col) ?? Promise.resolve()).then(async () => {
      const m = await load(col)
      const rec = make(m)
      await fs.mkdir(recDir, { recursive: true })
      const line = `${torn.has(col) ? '\n' : ''}${JSON.stringify(rec)}\n`
      await fs.appendFile(join(recDir, `${col}.log`), line)
      m.set(rec.id, rec); torn.delete(col)
      logLines.set(col, (logLines.get(col) ?? 0) + 1); logBytes.set(col, (logBytes.get(col) ?? 0) + Buffer.byteLength(line))
      if ((logLines.get(col) ?? 0) >= COMPACT_LINES || (logBytes.get(col) ?? 0) >= COMPACT_BYTES) await compact(col, m).catch(() => {})
    })
    queue.set(col, next.catch(() => {}))
    return next
  }

  const records: RecordStore = {
    async get(col, id) { return (await load(col)).get(id) as never },
    async put(col, rec) { await mutate(col, () => rec) },
    async list(col, o) { return [...(await load(col)).values()].filter((r) => o?.includeDeleted || !r.deleted) as never },
    async remove(col, id) {
      await mutate(col, (m) => {
        const prev = m.get(id)
        return { ...(prev ?? { id }), id, deleted: true, updatedAt: Math.max(Date.now(), (prev?.updatedAt ?? 0) + 1) } as BaseRecord
      })
    },
  }

  const findBook = async (id: string) => {
    check('id', id)
    const exact = new RegExp(`^${id}\\.[a-z0-9]+$`)
    try {
      for (const e of await fs.readdir(bookDir, { withFileTypes: true })) if (e.isFile() && exact.test(e.name)) return e.name
    } catch { /* no books yet */ }
    return undefined
  }
  const files: Omit<FileStore, 'getBlob'> = {
    async put(id, ext, bytes) {
      check('id', id); check('ext', ext)
      await fs.mkdir(bookDir, { recursive: true })
      const p = join(bookDir, `${id}.${ext}`)
      try {
        await fs.writeFile(`${p}.tmp`, bytes)
        await fs.rename(`${p}.tmp`, p)
      } catch (e) {
        await fs.rm(`${p}.tmp`, { force: true }).catch(() => {})
        throw e
      }
    },
    async get(id) { const n = await findBook(id); return n ? new Uint8Array(await fs.readFile(join(bookDir, n))) : undefined },
    async has(id) { return (await findBook(id)) !== undefined },
    async ids() {
      try { return (await fs.readdir(bookDir)).map((n) => /^([0-9a-f]+)\.[a-z0-9]+$/.exec(n)?.[1]).filter((x): x is string => !!x) } catch { return [] }
    },
    async remove(id) { const n = await findBook(id); if (n) await fs.rm(join(bookDir, n)) },
    async usage() {
      let used = 0
      try { for (const n of await fs.readdir(bookDir)) used += (await fs.stat(join(bookDir, n))).size } catch { /* none yet */ }
      return { usedBytes: used }
    },
  }
  /** Where a book's file is on disk (main process only; never exposed to the page). */
  const filePath = async (id: string) => { const n = await findBook(id); return n ? join(bookDir, n) : undefined }
  /** Resolves once every queued record write has reached the disk. */
  const idle = async () => { await Promise.all([...queue.values()]) }
  return { records, files, idle, filePath }
}

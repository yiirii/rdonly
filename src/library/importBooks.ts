import { sha256Hex } from '../core/hash'
import { COMIC_FORMATS, detectFormat, type BookFormat } from '../core/formats'
import { looksLikeWebtoon } from '../core/webtoon'
import { extractMeta } from '../core/metadata'
import { defaultTag } from '../core/tags'
import { titleFromFileName } from '../core/title'
import type { FileStore, RecordStore } from '../storage/types'
import type { BookRecord, ImportResult } from './types'

export interface ImportDeps {
  records: RecordStore
  files: FileStore
  now?: () => number
  /** Turns a cover into a small data URL; injected so it can run without a canvas in tests. */
  thumb?: (cover: Blob) => Promise<string | undefined>
  /** Sizes of the first pages of a comic, used to spot webtoons; injectable for tests. */
  pageSizes?: (format: BookFormat, bytes: Uint8Array) => Promise<{ w: number; h: number }[]>
  /** Called as each book finishes (in finishing order). */
  onProgress?: (done: number, total: number, result: ImportResult) => void
  /** Books handled at once. Two keeps the disk busy while the next book is read, with at most two books in memory. */
  concurrency?: number
}

const defaultPageSizes = async (format: BookFormat, bytes: Uint8Array) => {
  if (typeof createImageBitmap !== 'function') return []
  const { firstPageSizes } = await import('../core/webtoon')
  return firstPageSizes(new Blob([bytes as unknown as BlobPart]), format)
}

const defaultThumb = async (cover: Blob) => {
  const { makeThumb, blobToDataUrl } = await import('../core/cover')
  return blobToDataUrl(await makeThumb(cover))
}

/** Time spent per import step (ms), summed; read by the perf test through #debug. */
export const importTimings: Record<string, number> = {}
;(globalThis as { __rdonlyImportTimings?: unknown }).__rdonlyImportTimings = importTimings
const clock = () => (typeof performance !== 'undefined' ? performance.now() : Date.now())
async function timed<T>(step: string, p: Promise<T> | T): Promise<T> {
  const t = clock(); try { return await p } finally { importTimings[step] = (importTimings[step] ?? 0) + clock() - t }
}

/** A file to import; its bytes are read only when its turn comes, so one book is in memory at a time. */
export interface ImportItem { name: string; read: () => Promise<Uint8Array> }

export async function importFiles(input: ImportItem[], deps: ImportDeps): Promise<ImportResult[]> {
  const out: ImportResult[] = new Array(input.length)
  const claims = new Map<string, Promise<unknown>>() // the same file twice in one batch: the second waits, then sees a duplicate
  let next = 0, done = 0
  const one = async (item: ImportItem): Promise<ImportResult> => {
    let bytes: Uint8Array
    try { bytes = await timed('read', item.read()) } catch { return { fileName: item.name, status: 'error', message: 'Could not read the file' } }
    try { return await importOne(item.name, bytes, deps, claims) } catch { return { fileName: item.name, status: 'error', message: 'Something went wrong saving this book' } }
  }
  const worker = async () => {
    while (next < input.length) {
      const i = next++
      out[i] = await one(input[i])
      deps.onProgress?.(++done, input.length, out[i])
    }
  }
  await Promise.all(Array.from({ length: Math.max(1, Math.min(deps.concurrency ?? 2, input.length)) }, worker))
  return out
}

async function importOne(name: string, bytes: Uint8Array, deps: ImportDeps, claims: Map<string, Promise<unknown>>): Promise<ImportResult> {
  const { records, files } = deps
  const now = deps.now ?? Date.now
  const format = detectFormat(name, bytes)
  if (!format) return { fileName: name, status: 'unsupported', message: 'Not an EPUB, PDF or comic file' }
  let id: string
  try { id = await timed('hash', sha256Hex(bytes)) } catch { return { fileName: name, status: 'error', message: 'Could not read the file' } }
  while (claims.has(id)) await claims.get(id)!.catch(() => {})
  let release!: () => void
  claims.set(id, new Promise<void>((r) => (release = r)))
  try { return await importNew(name, bytes, deps, id, format) } finally { claims.delete(id); release() }
}

async function importNew(name: string, bytes: Uint8Array, deps: ImportDeps, id: string, format: BookFormat): Promise<ImportResult> {
  const { records, files } = deps
  const now = deps.now ?? Date.now

  const existing = await records.get<BookRecord>('books', id)
  if (existing && !existing.deleted) {
    if (await files.has(id)) return { fileName: name, status: 'duplicate', bookId: id }
    try { await files.put(id, format, bytes) } catch { return { fileName: name, status: 'error', bookId: id, message: 'Not enough storage space' } }
    return { fileName: name, status: 'relinked', bookId: id }
  }

  let meta
  try { meta = await timed('meta', extractMeta(format, bytes)) } catch { return { fileName: name, status: 'error', message: 'The file looks damaged' } }
  let coverThumb: string | undefined
  if (meta.cover) { try { coverThumb = await timed('thumb', (deps.thumb ?? defaultThumb)(meta.cover)) } catch { /* placeholder cover is fine */ } }

  let tag = defaultTag(format, meta)
  if (COMIC_FORMATS.includes(format)) {
    try { if (looksLikeWebtoon(await timed('webtoon', (deps.pageSizes ?? defaultPageSizes)(format, bytes)))) tag = 'webtoon' } catch { /* keep the default */ }
  }
  const t = now()
  const rec: BookRecord = {
    // Newer than a delete that may have come from a device whose clock runs ahead.
    id, updatedAt: existing ? Math.max(t, existing.updatedAt + 1) : t, title: meta.title ?? titleFromFileName(name), format, tag,
    fileName: name, fileSize: bytes.length, addedAt: t,
    ...(meta.author && { author: meta.author }), ...(meta.series && { series: meta.series }),
    ...(meta.volume !== undefined && { volume: meta.volume }), ...(coverThumb && { coverThumb }),
  }
  // File first, record second: a book never appears without its file.
  try { await timed('saveFile', files.put(id, format, bytes)) } catch { return { fileName: name, status: 'error', message: 'Not enough storage space' } }
  try { await timed('saveRecord', records.put('books', rec)) } catch {
    await files.remove(id).catch(() => {})
    return { fileName: name, status: 'error', message: 'Could not save to storage' }
  }
  return { fileName: name, status: 'added', bookId: id }
}

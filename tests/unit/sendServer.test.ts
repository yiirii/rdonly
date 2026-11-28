// @vitest-environment node
import { describe, it, expect, afterEach } from 'vitest'
import { createSendServer, type SendBook } from '../../electron/sendServer'
import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const dir = mkdtempSync(join(tmpdir(), 'send-'))
const id = (n: number) => n.toString(16).padStart(64, '0')
const books: SendBook[] = [
  { id: id(1), title: 'Berserk Vol. 1', series: 'Berserk', volume: 1, fileName: 'Berserk v01.cbz', ext: 'cbz', size: 5 },
  { id: id(2), title: 'Berserk Vol. 2', series: 'Berserk', volume: 2, fileName: 'Berserk v02.cbz', ext: 'cbz', size: 5 },
  { id: id(3), title: 'Dune <script>', fileName: 'dune.epub', ext: 'epub', size: 4, cover: 'data:image/webp;base64,AAAA' },
]
writeFileSync(join(dir, `${id(1)}.cbz`), 'VOL01'); writeFileSync(join(dir, `${id(2)}.cbz`), 'VOL02'); writeFileSync(join(dir, `${id(3)}.epub`), 'DUNE')

let srv: Awaited<ReturnType<typeof createSendServer>> | undefined
afterEach(async () => { await srv?.stop(); srv = undefined })
const start = (o: Partial<Parameters<typeof createSendServer>[0]> = {}) => createSendServer({
  books: async () => books, filePath: async (bid) => { const b = books.find((x) => x.id === bid); return b && join(dir, `${b.id}.${b.ext}`) },
  host: '127.0.0.1', port: 0, ...o,
})

describe('send-to-phone server', () => {
  it('serves a page listing every book behind a secret link (titles escaped)', async () => {
    srv = await start()
    const html = await (await fetch(srv.url)).text()
    expect(html).toContain('Berserk Vol. 1')
    expect(html).toContain('Dune &lt;script&gt;')
    expect(html).not.toContain('<script>alert')
    const bad = await fetch(srv.url.replace(srv.token, 'x'.repeat(srv.token.length)))
    expect(bad.status).toBe(404)
    expect((await fetch(new URL('/', srv.url))).status).toBe(404)
  })
  it('downloads a book with its original file name', async () => {
    srv = await start()
    const r = await fetch(`${srv.url}book/${id(1)}`)
    expect(r.status).toBe(200)
    expect(r.headers.get('content-disposition')).toContain('Berserk%20v01.cbz')
    expect(await r.text()).toBe('VOL01')
  })
  it('a whole series comes as one .zip with each volume inside', async () => {
    srv = await start()
    const r = await fetch(`${srv.url}series/${encodeURIComponent('berserk')}`)
    expect(r.status).toBe(200)
    expect(r.headers.get('content-disposition')).toContain('Berserk.zip')
    const buf = Buffer.from(await r.arrayBuffer())
    expect(buf.subarray(0, 2).toString()).toBe('PK')
    expect(buf.includes('Berserk v01.cbz')).toBe(true)
    expect(buf.includes('VOL02')).toBe(true) // stored, not compressed: books are already compressed
  })
  it('only reads: unknown ids, odd paths and other methods are refused', async () => {
    srv = await start()
    expect((await fetch(`${srv.url}book/../../etc/passwd`)).status).toBe(404)
    expect((await fetch(`${srv.url}book/${id(9)}`)).status).toBe(404)
    expect((await fetch(srv.url, { method: 'POST' })).status).toBe(405)
  })
  it('switches itself off after the idle limit', async () => {
    srv = await start({ idleMs: 60 })
    await new Promise((r) => setTimeout(r, 150))
    expect(srv.running()).toBe(false)
  })
})

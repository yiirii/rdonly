import { createServer, type IncomingMessage, type ServerResponse } from 'node:http'
import { createReadStream } from 'node:fs'
import { randomBytes, timingSafeEqual } from 'node:crypto'
import type { AddressInfo } from 'node:net'
import { ZipFile } from 'yazl'

export interface SendBook { id: string; title: string; author?: string; series?: string; volume?: number; fileName: string; ext: string; size: number; cover?: string }

/**
 * "Send to phone": a small read-only web page on the laptop, reachable on the home Wi-Fi only through a secret link.
 * Off until asked for; switches itself off after `idleMs` without a request.
 */
export async function createSendServer(o: {
  books(): Promise<SendBook[]>
  filePath(id: string): Promise<string | undefined>
  host?: string; port?: number; idleMs?: number; publicHost?: string
}) {
  const token = randomBytes(18).toString('base64url')
  const base = `/${token}/`
  let idle: ReturnType<typeof setTimeout> | undefined
  let live = true
  const bump = () => { clearTimeout(idle); idle = setTimeout(() => void stop(), o.idleMs ?? 30 * 60_000) }

  const okToken = (p: string) => {
    const t = p.split('/')[1] ?? ''
    return t.length === token.length && timingSafeEqual(Buffer.from(t), Buffer.from(token))
  }
  const notFound = (res: ServerResponse) => { res.writeHead(404, { 'content-type': 'text/plain' }).end('Not found') }
  const disposition = (name: string) => `attachment; filename="${name.replace(/[^\x20-\x7e]|"/g, '_')}"; filename*=UTF-8''${encodeURIComponent(name)}`

  async function handle(req: IncomingMessage, res: ServerResponse) {
    const path = decodeURIComponent((req.url ?? '/').split('?')[0])
    if (!okToken(path)) return notFound(res)
    if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405, { allow: 'GET' }).end(); return }
    bump()
    const rest = path.slice(base.length)
    const books = await o.books()
    if (rest === '') {
      res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'referrer-policy': 'no-referrer' })
      return void res.end(page(books))
    }
    let m = /^book\/([0-9a-f]{64})$/.exec(rest)
    if (m) {
      const b = books.find((x) => x.id === m![1]); const p = b && (await o.filePath(b.id))
      if (!b || !p) return notFound(res)
      res.writeHead(200, { 'content-type': 'application/octet-stream', 'content-length': String(b.size), 'content-disposition': disposition(b.fileName) })
      if (req.method === 'HEAD') return void res.end()
      return void createReadStream(p).on('error', () => res.destroy()).pipe(res)
    }
    m = /^series\/(.+)$/.exec(rest)
    if (m) {
      const key = m[1].trim().toLowerCase()
      const vols = books.filter((b) => b.series?.trim().replace(/\s+/g, ' ').toLowerCase() === key)
      if (!vols.length) return notFound(res)
      const name = vols[0].series!.trim()
      res.writeHead(200, { 'content-type': 'application/zip', 'content-disposition': disposition(`${name}.zip`) })
      if (req.method === 'HEAD') return void res.end()
      const zip = new ZipFile()
      const used = new Set<string>()
      for (const b of vols) {
        const p = await o.filePath(b.id); if (!p) continue
        let n = b.fileName; for (let i = 2; used.has(n.toLowerCase()); i++) n = b.fileName.replace(/(\.[^.]+)?$/, ` (${i})$1`)
        used.add(n.toLowerCase())
        zip.addFile(p, n, { compress: false }) // books are already compressed
      }
      zip.end()
      return void zip.outputStream.on('error', () => res.destroy()).pipe(res)
    }
    m = /^cover\/([0-9a-f]{64})$/.exec(rest)
    if (m) {
      const c = books.find((x) => x.id === m![1])?.cover
      const d = c && /^data:(image\/[a-z+]+);base64,(.*)$/.exec(c)
      if (!d) return notFound(res)
      res.writeHead(200, { 'content-type': d[1], 'cache-control': 'max-age=3600' })
      return void res.end(Buffer.from(d[2], 'base64'))
    }
    notFound(res)
  }

  const server = createServer((req, res) => { handle(req, res).catch(() => { if (!res.headersSent) res.writeHead(500).end(); else res.destroy() }) })
  await new Promise<void>((ok, fail) => { server.once('error', fail); server.listen(o.port ?? 0, o.host ?? '0.0.0.0', () => ok()) })
  const port = (server.address() as AddressInfo).port
  bump()
  async function stop() {
    if (!live) return
    live = false; clearTimeout(idle)
    server.closeAllConnections?.()
    await new Promise<void>((ok) => server.close(() => ok()))
  }
  return { token, port, url: `http://${o.publicHost ?? o.host ?? '127.0.0.1'}:${port}${base}`, stop, running: () => live }
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!))
const size = (n: number) => (n < 1e6 ? `${Math.max(1, Math.round(n / 1e3))} KB` : `${(n / 1e6).toFixed(n < 1e8 ? 1 : 0)} MB`)

/** The phone page: dark and flat like the app, grouped by series, a search box, one tap per book or per series. */
function page(books: SendBook[]): string {
  const groups = new Map<string, SendBook[]>()
  for (const b of books) { const k = b.series?.trim() ? b.series.trim().replace(/\s+/g, ' ') : ''; if (!groups.has(k)) groups.set(k, []); groups.get(k)!.push(b) }
  const singles = groups.get('') ?? []; groups.delete('')
  const row = (b: SendBook) => `<li data-q="${esc(`${b.title} ${b.author ?? ''} ${b.series ?? ''}`.toLowerCase())}">
    ${b.cover ? `<img src="cover/${b.id}" alt="" loading="lazy">` : '<span class="ph"></span>'}
    <div class="t"><b>${esc(b.title)}</b><small>${esc(b.author ?? '')}${b.author ? ' · ' : ''}${size(b.size)}</small></div>
    <a class="dl" href="book/${b.id}" download>Download</a></li>`
  const series = [...groups.entries()].sort((a, z) => a[0].localeCompare(z[0])).map(([name, vols]) => {
    vols.sort((a, z) => (a.volume ?? 0) - (z.volume ?? 0) || a.title.localeCompare(z.title, undefined, { numeric: true }))
    const total = vols.reduce((n, b) => n + b.size, 0)
    return `<section data-q="${esc(name.toLowerCase())}"><header><h2>${esc(name)}</h2><a class="dl all" href="series/${encodeURIComponent(name.toLowerCase())}" download>All ${vols.length} · ${size(total)}</a></header><ul>${vols.map(row).join('')}</ul></section>`
  }).join('')
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>Rd Only · Send to phone</title><style>
:root{color-scheme:dark}*{box-sizing:border-box}body{margin:0;background:#111214;color:#ececea;font:16px/1.4 -apple-system,system-ui,sans-serif;padding:max(16px,env(safe-area-inset-top)) 16px 40px}
h1{font:700 28px/1.2 Georgia,serif;margin:8px 4px 4px}p.lead{margin:0 4px 14px;color:#9c9c98;font-size:14.5px}
input{width:100%;border:0;border-radius:12px;padding:12px 14px;font:16px inherit;background:#1c1d21;color:inherit;margin-bottom:10px}
section{margin-top:18px}header{display:flex;align-items:center;gap:10px;margin:0 4px 6px}h2{flex:1;margin:0;font:700 18px Georgia,serif}
ul{list-style:none;margin:0;padding:0;background:#1a1b1e;border-radius:14px;box-shadow:inset 0 1px 0 rgba(255,255,255,.06)}
li{display:flex;align-items:center;gap:12px;padding:10px 12px}li+li{border-top:1px solid rgba(255,255,255,.05)}
li img,.ph{width:36px;height:54px;border-radius:4px;object-fit:cover;background:#2a2c31;flex:none}.t{flex:1;min-width:0}.t b{display:block;font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.t small{color:#9c9c98}
a.dl{flex:none;text-decoration:none;color:#0f1420;background:#8fb0ff;border-radius:10px;padding:8px 12px;font-weight:600;font-size:14px;box-shadow:inset 0 1px 0 rgba(255,255,255,.35),0 3px 0 #4a5d8c}
a.dl:active{transform:translateY(2px);box-shadow:inset 0 1px 0 rgba(255,255,255,.35),0 1px 0 #4a5d8c}a.all{background:#2a2c31;color:#ececea;box-shadow:inset 0 1px 0 rgba(255,255,255,.08),0 3px 0 #08090a}
.hide{display:none}
</style></head><body>
<h1>Send to phone</h1><p class="lead">Tap Download. Files go to Files › Downloads. Then open Rd Only, tap Import and pick them. A series comes as a .zip: tap it in Files to unzip.</p>
<input type="search" placeholder="Search ${books.length} books" aria-label="Search" oninput="var q=this.value.toLowerCase();document.querySelectorAll('li').forEach(function(l){l.classList.toggle('hide',q&&l.dataset.q.indexOf(q)<0&&(l.closest('section')||{dataset:{q:''}}).dataset.q.indexOf(q)<0)});document.querySelectorAll('section').forEach(function(s){s.classList.toggle('hide',!s.querySelector('li:not(.hide)'))})">
${series}${singles.length ? `<section data-q=""><header><h2>Books</h2></header><ul>${singles.map(row).join('')}</ul></section>` : ''}
</body></html>`
}

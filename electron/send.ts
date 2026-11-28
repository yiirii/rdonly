import { networkInterfaces } from 'node:os'
import QRCode from 'qrcode'
import { createSendServer, type SendBook } from './sendServer'
import type { createDiskStorage } from './storage'

export interface SendInfo { running: boolean; url?: string; qr?: string; others?: string[]; until?: number }
const PORT = 47823 // fixed, so Windows remembers the "allow on private networks" answer
const IDLE_MS = 30 * 60_000

let srv: Awaited<ReturnType<typeof createSendServer>> | undefined
let info: SendInfo = { running: false }

/** Home-network addresses, most likely first (192.168.x, then 10.x, then 172.16–31.x). */
export function lanAddresses(): string[] {
  const out: string[] = []
  for (const list of Object.values(networkInterfaces())) for (const a of list ?? []) if (a.family === 'IPv4' && !a.internal) out.push(a.address)
  const rank = (ip: string) => (ip.startsWith('192.168.') ? 0 : ip.startsWith('10.') ? 1 : /^172\.(1[6-9]|2\d|3[01])\./.test(ip) ? 2 : 3)
  return out.sort((a, z) => rank(a) - rank(z))
}

interface BookRec { id: string; deleted?: boolean; title: string; author?: string; series?: string; volume?: number; fileName: string; fileSize: number; coverThumb?: string; format: string }

export async function startSend(storage: ReturnType<typeof createDiskStorage>): Promise<SendInfo> {
  if (srv?.running()) return info
  const ips = lanAddresses()
  if (!ips.length) return { running: false }
  const books = async (): Promise<SendBook[]> => {
    const all = (await storage.records.list('books')) as unknown as BookRec[]
    const out: SendBook[] = []
    for (const b of all) {
      if (b.deleted) continue
      const p = await storage.filePath(b.id); if (!p) continue
      const ext = p.split('.').pop() ?? b.format
      const fileName = /\.[a-z0-9]+$/i.test(b.fileName) ? b.fileName : `${b.title}.${ext}`
      out.push({ id: b.id, title: b.title, author: b.author, series: b.series, volume: b.volume, fileName, ext, size: b.fileSize, cover: b.coverThumb })
    }
    return out
  }
  const make = (port: number) => createSendServer({ books, filePath: storage.filePath, host: '0.0.0.0', port, publicHost: ips[0], idleMs: IDLE_MS })
  srv = await make(PORT).catch(() => make(0))
  const url = srv.url
  const qr = await QRCode.toString(url, { type: 'svg', margin: 1, errorCorrectionLevel: 'M', color: { dark: '#111214', light: '#ececea' } })
  info = { running: true, url, qr, others: ips.slice(1).map((ip) => url.replace(ips[0], ip)), until: Date.now() + IDLE_MS }
  return info
}
export async function stopSend(): Promise<SendInfo> { await srv?.stop(); srv = undefined; info = { running: false }; return info }
export function sendStatus(): SendInfo { if (srv && !srv.running()) { srv = undefined; info = { running: false } } return info }

import { app, BrowserWindow, ipcMain, shell } from 'electron'
import { join } from 'node:path'
import { createDiskStorage } from './storage'
import { startSend, stopSend, sendStatus } from './send'

const storage = createDiskStorage(app.getPath('userData'))
type Area = 'records' | 'files' | 'send'
const ALLOWED: Record<Area, string[]> = {
  records: ['get', 'put', 'list', 'remove'],
  files: ['put', 'get', 'has', 'ids', 'remove', 'usage'],
  send: ['start', 'stop', 'status'],
}

ipcMain.handle('rdonly', (_e, area: Area, method: string, args: unknown[]) => {
  if (!ALLOWED[area]?.includes(method)) throw new Error(`Not allowed: ${area}.${method}`)
  if (area === 'send') return method === 'start' ? startSend(storage) : method === 'stop' ? stopSend() : sendStatus()
  const target = storage[area] as unknown as Record<string, (...a: unknown[]) => unknown>
  return target[method](...args)
})

function createWindow() {
  const win = new BrowserWindow({
    width: 1280, height: 860, minWidth: 420, minHeight: 600,
    backgroundColor: '#111214', autoHideMenuBar: true, title: 'Rd Only', show: false,
    icon: join(__dirname, 'app', 'icons', 'icon-512.png'),
    webPreferences: { preload: join(__dirname, 'preload.cjs'), contextIsolation: true, nodeIntegration: false, sandbox: true },
  })
  win.removeMenu()
  // Let the page save the reading position, and the disk catch up, before the window goes away.
  let closing = false
  win.on('close', (e) => {
    if (closing) return
    e.preventDefault()
    closing = true
    const done = async () => { await storage.idle().catch(() => {}); if (!win.isDestroyed()) win.destroy() }
    const timer = setTimeout(done, 1500)
    ipcMain.once('rdonly:ready-to-close', () => { clearTimeout(timer); void done() })
    win.webContents.send('rdonly:before-close')
  })
  win.once('ready-to-show', () => win.show())
  win.webContents.setWindowOpenHandler(({ url }) => { if (/^https?:/.test(url)) void shell.openExternal(url); return { action: 'deny' } })
  win.webContents.on('will-navigate', (e) => e.preventDefault())
  void win.loadFile(join(__dirname, 'app', 'index.html'))
}

app.whenReady().then(createWindow)
app.on('window-all-closed', () => { void storage.idle().finally(() => app.quit()) })

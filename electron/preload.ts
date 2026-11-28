import { contextBridge, ipcRenderer } from 'electron'

const call = (area: string, method: string) => (...args: unknown[]) => ipcRenderer.invoke('rdonly', area, method, args)

contextBridge.exposeInMainWorld('rdonly', {
  platform: 'electron',
  records: { get: call('records', 'get'), put: call('records', 'put'), list: call('records', 'list'), remove: call('records', 'remove') },
  send: { start: call('send', 'start'), stop: call('send', 'stop'), status: call('send', 'status') },
  onBeforeClose: (save: () => Promise<void>) => {
    ipcRenderer.on('rdonly:before-close', async () => {
      try { await save() } finally { ipcRenderer.send('rdonly:ready-to-close') }
    })
  },
  files: { put: call('files', 'put'), get: call('files', 'get'), has: call('files', 'has'), ids: call('files', 'ids'), remove: call('files', 'remove'), usage: call('files', 'usage') },
})

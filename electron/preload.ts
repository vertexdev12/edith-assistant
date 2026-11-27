// Preload: contextBridge orqali xavfsiz va cheklangan API.
import { contextBridge, ipcRenderer, type IpcRendererEvent } from 'electron'
import type { BridgeEvent, EdithBridge } from '../src/types/bridge'

const ALLOWED_EVENTS: BridgeEvent[] = ['settings-changed', 'hotkey-wake', 'memory-changed', 'notes-changed', 'cursor']

const bridge: EdithBridge = {
  isElectron: true,
  getSettings: () => ipcRenderer.invoke('settings:get'),
  saveSettings: (patch) => ipcRenderer.invoke('settings:save', patch),
  getApiKey: () => ipcRenderer.invoke('settings:apiKey'),

  memoryList: () => ipcRenderer.invoke('memory:list'),
  memorySave: (items) => ipcRenderer.invoke('memory:save', items),
  notesList: () => ipcRenderer.invoke('notes:list'),
  notesSave: (items) => ipcRenderer.invoke('notes:save', items),

  captureScreen: () => ipcRenderer.invoke('screen:capture'),
  systemInfo: () => ipcRenderer.invoke('system:info'),
  open: (req) => ipcRenderer.invoke('system:open', req),
  pickModelFile: () => ipcRenderer.invoke('model:pick'),
  readFile: (p) => ipcRenderer.invoke('model:read', p),

  setIgnoreMouse: (ignore) => ipcRenderer.send('window:ignore-mouse', ignore),
  startDrag: () => ipcRenderer.send('window:drag-start'),
  stopDrag: () => ipcRenderer.send('window:drag-stop'),
  resizeBy: (delta) => ipcRenderer.send('window:resize-by', delta),
  openSettings: () => ipcRenderer.send('window:open-settings'),
  hideWindow: () => ipcRenderer.send('window:hide'),

  on: (channel, cb) => {
    if (!ALLOWED_EVENTS.includes(channel)) return () => {}
    const listener = (_e: IpcRendererEvent, ...args: unknown[]) => cb(...args)
    ipcRenderer.on(channel, listener)
    return () => ipcRenderer.removeListener(channel, listener)
  },
}

contextBridge.exposeInMainWorld('edith', bridge)

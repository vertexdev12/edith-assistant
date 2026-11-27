// IPC handler'lar — renderer faqat shu kanallar orqali tizimga murojaat qiladi.
import { app, BrowserWindow, dialog, ipcMain, screen } from 'electron'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import type { MemoryItem, Note, OpenRequest, Settings, SystemInfo } from '../src/types/bridge'
import { openTarget } from './launcher'
import { captureScreen } from './screen'
import * as store from './store'
import { broadcast, getAssistantWindow, openSettingsWindow } from './windows'

let dragTimer: NodeJS.Timeout | null = null
/** Foydalanuvchi tanlagan model fayllari — faqat shularni o'qishga ruxsat */
const allowedModelFiles = new Set<string>()

export function registerIpc() {
  // ---------- Sozlamalar ----------
  ipcMain.handle('settings:get', () => store.publicSettings(store.loadSettings()))
  ipcMain.handle('settings:save', (_e, patch: Partial<Settings>) => {
    // Maskalangan kalit qaytib kelsa — eski kalitni saqlaymiz
    if (typeof patch.geminiApiKey === 'string' && patch.geminiApiKey.startsWith('••••')) {
      delete patch.geminiApiKey
    }
    const next = store.saveSettings(patch)
    const win = getAssistantWindow()
    if (win && (patch.windowWidth || patch.windowHeight)) {
      win.setSize(next.windowWidth, next.windowHeight)
    }
    const pub = store.publicSettings(next)
    broadcast('settings-changed', pub)
    return pub
  })
  ipcMain.handle('settings:apiKey', () => store.resolveApiKey())

  // ---------- Xotira va eslatmalar ----------
  ipcMain.handle('memory:list', () => store.loadMemory())
  ipcMain.handle('memory:save', (_e, items: MemoryItem[]) => {
    store.saveMemory(items)
    broadcast('memory-changed')
  })
  ipcMain.handle('notes:list', () => store.loadNotes())
  ipcMain.handle('notes:save', (_e, items: Note[]) => {
    store.saveNotes(items)
    broadcast('notes-changed')
  })

  // ---------- Tool'lar uchun tizim imkoniyatlari ----------
  ipcMain.handle('screen:capture', () => captureScreen(getAssistantWindow()))
  ipcMain.handle('system:info', (): SystemInfo => {
    const now = new Date()
    return {
      now: now.toLocaleString(),
      isoTime: now.toISOString(),
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      platform: process.platform,
      osRelease: os.release(),
      hostname: os.hostname(),
      uptimeHours: Math.round((os.uptime() / 3600) * 10) / 10,
      cpuModel: os.cpus()[0]?.model ?? 'unknown',
      cpuCount: os.cpus().length,
      loadAvg: os.loadavg().map((n) => Math.round(n * 100) / 100),
      totalMemGB: Math.round((os.totalmem() / 1e9) * 10) / 10,
      freeMemGB: Math.round((os.freemem() / 1e9) * 10) / 10,
      appVersion: app.getVersion(),
    }
  })
  ipcMain.handle('system:open', (_e, req: OpenRequest) => openTarget(req, store.loadSettings()))

  // ---------- 3D model fayllari ----------
  ipcMain.handle('model:pick', async (e) => {
    const parent = BrowserWindow.fromWebContents(e.sender) ?? undefined
    const res = await dialog.showOpenDialog(parent!, {
      title: '3D model tanlang',
      filters: [{ name: '3D model', extensions: ['glb', 'vrm'] }],
      properties: ['openFile'],
    })
    if (res.canceled || !res.filePaths[0]) return null
    allowedModelFiles.add(path.resolve(res.filePaths[0]))
    return res.filePaths[0]
  })
  ipcMain.handle('model:read', (_e, file: string) => {
    const resolved = path.resolve(file)
    const ext = path.extname(resolved).toLowerCase()
    const saved = store.loadSettings().avatar.path
    // Faqat .glb/.vrm va foydalanuvchi o'zi tanlagan fayllar
    if (!['.glb', '.vrm'].includes(ext)) throw new Error('Faqat .glb yoki .vrm')
    if (!allowedModelFiles.has(resolved) && (!saved || path.resolve(saved) !== resolved)) {
      throw new Error('Bu faylni o‘qishga ruxsat yo‘q')
    }
    const buf = fs.readFileSync(resolved)
    return buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength)
  })

  // ---------- Oyna boshqaruvi ----------
  ipcMain.on('window:ignore-mouse', (e, ignore: boolean) => {
    BrowserWindow.fromWebContents(e.sender)?.setIgnoreMouseEvents(ignore, { forward: true })
  })

  ipcMain.on('window:drag-start', (e) => {
    const win = BrowserWindow.fromWebContents(e.sender)
    if (!win) return
    const startCursor = screen.getCursorScreenPoint()
    const [startX, startY] = win.getPosition()
    if (dragTimer) clearInterval(dragTimer)
    dragTimer = setInterval(() => {
      if (win.isDestroyed()) return stopDrag()
      const c = screen.getCursorScreenPoint()
      win.setPosition(startX + c.x - startCursor.x, startY + c.y - startCursor.y)
    }, 8)
  })
  ipcMain.on('window:drag-stop', () => stopDrag())

  ipcMain.on('window:resize-by', (e, delta: number) => {
    const win = BrowserWindow.fromWebContents(e.sender)
    if (!win) return
    const [w, h] = win.getSize()
    const ratio = h / w
    const nw = Math.max(220, Math.min(1200, Math.round(w + delta)))
    const nh = Math.round(nw * ratio)
    const [x, y] = win.getPosition()
    // Pastki-o'ng burchakni joyida ushlab, o'lchamni o'zgartiramiz
    win.setBounds({ x: x - (nw - w), y: y - (nh - h), width: nw, height: nh })
    store.saveSettings({ windowWidth: nw, windowHeight: nh })
  })

  ipcMain.on('window:open-settings', () => openSettingsWindow())
  ipcMain.on('window:hide', () => getAssistantWindow()?.hide())
}

function stopDrag() {
  if (dragTimer) clearInterval(dragTimer)
  dragTimer = null
}

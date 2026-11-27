// Oynalar: shaffof "always on top" assistent oynasi va oddiy sozlamalar oynasi.
import { BrowserWindow, screen } from 'electron'
import path from 'node:path'
import type { Settings } from '../src/types/bridge'

const PRELOAD = path.join(__dirname, 'preload.js')
const DEV_URL = process.env.VITE_DEV_SERVER_URL
const INDEX_HTML = path.join(__dirname, '../dist/index.html')

let assistantWin: BrowserWindow | null = null
let settingsWin: BrowserWindow | null = null

function load(win: BrowserWindow, hash = '') {
  if (DEV_URL) void win.loadURL(`${DEV_URL}${hash ? `#${hash}` : ''}`)
  else void win.loadFile(INDEX_HTML, { hash })
}

const secureWebPrefs = {
  preload: PRELOAD,
  contextIsolation: true,
  nodeIntegration: false,
  sandbox: true,
  backgroundThrottling: false, // ovoz/animatsiya fon rejimida ham ishlasin
}

export function createAssistantWindow(settings: Settings) {
  const { workArea } = screen.getPrimaryDisplay()
  const width = settings.windowWidth
  const height = settings.windowHeight

  assistantWin = new BrowserWindow({
    width,
    height,
    x: workArea.x + workArea.width - width - 24,
    y: workArea.y + workArea.height - height - 24,
    frame: false,
    transparent: true,
    backgroundColor: '#00000000',
    hasShadow: false,
    resizable: true,
    skipTaskbar: true,
    alwaysOnTop: true,
    fullscreenable: false,
    webPreferences: secureWebPrefs,
  })

  assistantWin.setAlwaysOnTop(true, 'screen-saver')
  assistantWin.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true })
  // Boshlanishida butun oyna "teshik" — klik orqadagi oynalarga o'tadi.
  // Renderer model/UI ustida hover bo'lganda buni o'chiradi.
  assistantWin.setIgnoreMouseEvents(true, { forward: true })

  // Tashqi havolalar Electron ichida ochilmasin
  assistantWin.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))

  load(assistantWin)
  assistantWin.on('closed', () => (assistantWin = null))
  return assistantWin
}

export function openSettingsWindow() {
  if (settingsWin && !settingsWin.isDestroyed()) {
    settingsWin.show()
    settingsWin.focus()
    return settingsWin
  }
  settingsWin = new BrowserWindow({
    width: 760,
    height: 720,
    title: 'E.D.I.T.H. — Sozlamalar',
    backgroundColor: '#0b0f14',
    autoHideMenuBar: true,
    webPreferences: secureWebPrefs,
  })
  settingsWin.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
  load(settingsWin, '/settings')
  settingsWin.on('closed', () => (settingsWin = null))
  return settingsWin
}

export const getAssistantWindow = () => assistantWin

export function broadcast(channel: string, ...args: unknown[]) {
  for (const win of BrowserWindow.getAllWindows()) {
    if (!win.isDestroyed()) win.webContents.send(channel, ...args)
  }
}

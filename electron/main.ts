// Electron main process — kirish nuqtasi.
import { app, globalShortcut, screen, session } from 'electron'
import path from 'node:path'
import { loadDotEnv } from './env'
import { registerIpc } from './ipc'
import { loadSettings } from './store'
import { createTray } from './tray'
import { broadcast, createAssistantWindow, getAssistantWindow } from './windows'

loadDotEnv([process.cwd(), path.join(__dirname, '..'), path.dirname(app.getPath('exe'))])

// Shaffof oynalar Linux'da ba'zan GPU kompozitsiyasini talab qiladi
if (process.platform === 'linux') {
  app.commandLine.appendSwitch('enable-transparent-visuals')
}

// Bitta nusxa ishlasin
if (!app.requestSingleInstanceLock()) {
  app.quit()
}

app.whenReady().then(() => {
  // Mikrofon va ekran ruxsatlari faqat o'z ilovamiz uchun
  session.defaultSession.setPermissionRequestHandler((_wc, permission, cb) => {
    cb(['media', 'display-capture', 'clipboard-sanitized-write'].includes(permission))
  })

  registerIpc()
  createAssistantWindow(loadSettings())
  createTray()

  // Kursorni butun ekran bo'ylab kuzatamiz (oynadan tashqarida ham) — 3D nigoh uchun
  let last = ''
  setInterval(() => {
    const win = getAssistantWindow()
    if (!win || win.isDestroyed() || !win.isVisible()) return
    const c = screen.getCursorScreenPoint()
    const b = win.getBounds()
    const nx = (c.x - (b.x + b.width / 2)) / (b.width / 2)
    const ny = (c.y - (b.y + b.height * 0.35)) / (b.height / 2)
    const key = `${nx.toFixed(3)},${ny.toFixed(3)}`
    if (key === last) return
    last = key
    win.webContents.send('cursor', { nx, ny })
  }, 33)

  // Global tezkor tugma: Ctrl/Cmd + Shift + Space — "Hey FRIDAY" o'rniga
  globalShortcut.register('CommandOrControl+Shift+Space', () => {
    const win = getAssistantWindow()
    if (win && !win.isVisible()) win.showInactive()
    broadcast('hotkey-wake')
  })
})

app.on('second-instance', () => getAssistantWindow()?.show())
app.on('will-quit', () => globalShortcut.unregisterAll())
// Tray ilovasi: oynalar yopilsa ham chiqib ketmaymiz
app.on('window-all-closed', () => {
  /* tray orqali "Chiqish" tanlanmaguncha ishlab turadi */
})

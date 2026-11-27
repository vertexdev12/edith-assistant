// System Tray: yashirish/ko'rsatish, sozlamalar, chiqish.
import { app, Menu, nativeImage, Tray } from 'electron'
import { getAssistantWindow, openSettingsWindow } from './windows'

let tray: Tray | null = null

/** 32x32 neon-ko'k doira ikonka — tashqi rasm faylisiz, dasturiy chiziladi */
function makeIcon() {
  const size = 32
  const buf = Buffer.alloc(size * size * 4)
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const d = Math.hypot(x - 15.5, y - 15.5)
      const i = (y * size + x) * 4
      const ring = d > 9 && d < 14
      const core = d < 5
      // BGRA tartibi
      if (ring || core) {
        buf[i] = 255; buf[i + 1] = 212; buf[i + 2] = 63; buf[i + 3] = 255
      } else if (d < 14) {
        buf[i] = 20; buf[i + 1] = 15; buf[i + 2] = 10; buf[i + 3] = 230
      }
    }
  }
  return nativeImage.createFromBitmap(buf, { width: size, height: size })
}

export function createTray() {
  tray = new Tray(makeIcon())
  tray.setToolTip('E.D.I.T.H.')

  const toggle = () => {
    const win = getAssistantWindow()
    if (!win) return
    if (win.isVisible()) win.hide()
    else {
      win.showInactive()
      win.setAlwaysOnTop(true, 'screen-saver')
    }
    rebuild()
  }

  const rebuild = () => {
    const visible = getAssistantWindow()?.isVisible() ?? false
    tray?.setContextMenu(
      Menu.buildFromTemplate([
        { label: visible ? 'Yashirish' : "Ko'rsatish", click: toggle },
        { label: 'Sozlamalar va xotira…', click: () => openSettingsWindow() },
        { type: 'separator' },
        { label: 'Chiqish', click: () => app.quit() },
      ]),
    )
  }

  tray.on('click', toggle)
  rebuild()
  return tray
}

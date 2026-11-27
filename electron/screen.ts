// Ekran rasmini olish (desktopCapturer). Assistent oynasi rasmga tushmasligi
// uchun olishdan oldin vaqtincha yashiriladi.
import { BrowserWindow, desktopCapturer, screen } from 'electron'

export async function captureScreen(win: BrowserWindow | null): Promise<string> {
  const display = win
    ? screen.getDisplayMatching(win.getBounds())
    : screen.getPrimaryDisplay()

  const wasVisible = win?.isVisible() ?? false
  if (wasVisible) {
    win!.setOpacity(0)
    await new Promise((r) => setTimeout(r, 120))
  }
  try {
    const { width, height } = display.size
    const scale = Math.min(1, 1600 / Math.max(width, height)) // tokenlarni tejash uchun kichraytiramiz
    const sources = await desktopCapturer.getSources({
      types: ['screen'],
      thumbnailSize: { width: Math.round(width * scale), height: Math.round(height * scale) },
    })
    const source =
      sources.find((s) => s.display_id === String(display.id)) ?? sources[0]
    if (!source) throw new Error('Ekran manbasi topilmadi')
    return `data:image/jpeg;base64,${source.thumbnail.toJPEG(80).toString('base64')}`
  } finally {
    if (wasVisible) win!.setOpacity(1)
  }
}

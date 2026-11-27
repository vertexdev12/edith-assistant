// URL yoki dastur ochish — faqat xavfsiz va ruxsat etilgan narsalar.
// Renderer tasdiq so'ragan bo'lsa ham, main process qayta tekshiradi.
import { shell } from 'electron'
import { spawn } from 'node:child_process'
import type { OpenRequest, OpenResult, Settings } from '../src/types/bridge'

export async function openTarget(req: OpenRequest, settings: Settings): Promise<OpenResult> {
  if (req.kind === 'url') return openUrl(req.target)
  return openApp(req.target, settings)
}

async function openUrl(raw: string): Promise<OpenResult> {
  let url: URL
  try {
    url = new URL(/^[a-z]+:\/\//i.test(raw) ? raw : `https://${raw}`)
  } catch {
    return { ok: false, message: `Noto'g'ri URL: ${raw}` }
  }
  // Faqat http/https/mailto — file:, javascript:, custom protokollar taqiqlanadi
  if (!['http:', 'https:', 'mailto:'].includes(url.protocol)) {
    return { ok: false, message: `Protokol ruxsat etilmagan: ${url.protocol}` }
  }
  await shell.openExternal(url.toString())
  return { ok: true, message: `Ochildi: ${url.toString()}` }
}

function openApp(name: string, settings: Settings): OpenResult {
  const entry = settings.allowedApps.find((a) => a.name.toLowerCase() === name.toLowerCase().trim())
  if (!entry) {
    const names = settings.allowedApps.map((a) => a.name).join(', ') || '(bo‘sh)'
    return {
      ok: false,
      message: `"${name}" ruxsat etilgan dasturlar ro'yxatida yo'q. Ruxsat etilganlar: ${names}. Sozlamalardan qo'shing.`,
    }
  }
  try {
    // shell: false — buyruq inyeksiyasining oldini oladi
    const child = spawn(entry.command, entry.args ?? [], { detached: true, stdio: 'ignore', shell: false })
    child.on('error', () => {})
    child.unref()
    return { ok: true, message: `${entry.name} ishga tushirildi.` }
  } catch (e) {
    return { ok: false, message: `Ishga tushirib bo'lmadi: ${(e as Error).message}` }
  }
}

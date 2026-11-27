// Platforma ko'prigi: Electron'da `window.edith` (preload), brauzerda esa
// localStorage/Web API'lar asosidagi fallback. Qolgan kod qaysi muhitda
// ishlayotganini bilishi shart emas.
import { DEFAULT_SETTINGS } from '../config/defaults'
import type { BridgeEvent, EdithBridge, MemoryItem, Note, Settings, SystemInfo } from '../types/bridge'

declare global {
  interface Window {
    edith?: EdithBridge
  }
}

type Listener = (...args: unknown[]) => void

function createWebBridge(): EdithBridge {
  const listeners = new Map<BridgeEvent, Set<Listener>>()
  const emit = (ch: BridgeEvent, ...args: unknown[]) => listeners.get(ch)?.forEach((l) => l(...args))
  const read = <T,>(key: string, fallback: T): T => {
    try {
      const raw = localStorage.getItem(key)
      return raw ? (JSON.parse(raw) as T) : fallback
    } catch {
      return fallback
    }
  }
  const write = (key: string, v: unknown) => {
    try {
      localStorage.setItem(key, JSON.stringify(v))
    } catch {
      /* private rejim va h.k. */
    }
  }
  const loadSettings = (): Settings => {
    const saved = read<Partial<Settings>>('edith.settings', {})
    return { ...DEFAULT_SETTINGS, ...saved, avatar: { ...DEFAULT_SETTINGS.avatar, ...(saved.avatar ?? {}) } }
  }
  const mask = (s: Settings): Settings => ({
    ...s,
    geminiApiKey: s.geminiApiKey ? `••••${s.geminiApiKey.slice(-4)}` : '',
  })

  // Boshqa tab'dagi (masalan sozlamalar) o'zgarishlarni ham tinglaymiz
  window.addEventListener('storage', (e) => {
    if (e.key === 'edith.settings') emit('settings-changed', mask(loadSettings()))
    if (e.key === 'edith.memory') emit('memory-changed')
    if (e.key === 'edith.notes') emit('notes-changed')
  })

  return {
    isElectron: true as const,
    async getSettings() {
      return mask(loadSettings())
    },
    async saveSettings(patch) {
      const cur = loadSettings()
      if (patch.geminiApiKey?.startsWith('••••')) delete patch.geminiApiKey
      const next = { ...cur, ...patch, avatar: { ...cur.avatar, ...(patch.avatar ?? {}) } }
      write('edith.settings', next)
      emit('settings-changed', mask(next))
      return mask(next)
    },
    async getApiKey() {
      return loadSettings().geminiApiKey || (import.meta.env.VITE_GEMINI_API_KEY as string | undefined) || ''
    },
    async memoryList() {
      return read<MemoryItem[]>('edith.memory', [])
    },
    async memorySave(items) {
      write('edith.memory', items)
      emit('memory-changed')
    },
    async notesList() {
      return read<Note[]>('edith.notes', [])
    },
    async notesSave(items) {
      write('edith.notes', items)
      emit('notes-changed')
    },
    async captureScreen() {
      // Brauzerda har safar foydalanuvchi ruxsati so'raladi
      const stream = await navigator.mediaDevices.getDisplayMedia({ video: true })
      try {
        const video = document.createElement('video')
        video.srcObject = stream
        video.muted = true
        await video.play()
        await new Promise((r) => setTimeout(r, 200))
        const scale = Math.min(1, 1600 / Math.max(video.videoWidth, video.videoHeight))
        const canvas = document.createElement('canvas')
        canvas.width = Math.round(video.videoWidth * scale)
        canvas.height = Math.round(video.videoHeight * scale)
        canvas.getContext('2d')!.drawImage(video, 0, 0, canvas.width, canvas.height)
        return canvas.toDataURL('image/jpeg', 0.8)
      } finally {
        stream.getTracks().forEach((t) => t.stop())
      }
    },
    async systemInfo(): Promise<SystemInfo> {
      const now = new Date()
      const nav = navigator as Navigator & { deviceMemory?: number }
      return {
        now: now.toLocaleString(),
        isoTime: now.toISOString(),
        timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
        platform: `web (${navigator.platform})`,
        osRelease: navigator.userAgent,
        hostname: location.hostname,
        uptimeHours: Math.round((performance.now() / 3.6e6) * 10) / 10,
        cpuModel: 'browser',
        cpuCount: navigator.hardwareConcurrency ?? 0,
        loadAvg: [],
        totalMemGB: nav.deviceMemory ?? 0,
        freeMemGB: 0,
        appVersion: 'web',
      }
    },
    async open(req) {
      if (req.kind === 'app') return { ok: false, message: 'Web rejimida dasturlarni ochib bo‘lmaydi.' }
      const url = /^[a-z]+:\/\//i.test(req.target) ? req.target : `https://${req.target}`
      if (!/^(https?|mailto):/i.test(url)) return { ok: false, message: 'Protokol ruxsat etilmagan' }
      window.open(url, '_blank', 'noopener')
      return { ok: true, message: `Ochildi: ${url}` }
    },
    async pickModelFile() {
      return new Promise<string | null>((resolve) => {
        const input = document.createElement('input')
        input.type = 'file'
        input.accept = '.glb,.vrm'
        input.onchange = () => {
          const f = input.files?.[0]
          // Web'da: blob URL + fayl nomi (kengaytmani aniqlash uchun)
          resolve(f ? `${URL.createObjectURL(f)}#${f.name}` : null)
        }
        input.click()
      })
    },
    async readFile(path) {
      const res = await fetch(path.split('#')[0])
      if (!res.ok) throw new Error(`Model yuklanmadi: ${res.status}`)
      return res.arrayBuffer()
    },
    setIgnoreMouse() {},
    startDrag() {},
    stopDrag() {},
    resizeBy() {},
    openSettings() {
      window.open(`${location.pathname}#/settings`, '_blank')
    },
    hideWindow() {},
    on(channel, cb) {
      if (!listeners.has(channel)) listeners.set(channel, new Set())
      listeners.get(channel)!.add(cb)
      return () => listeners.get(channel)?.delete(cb)
    },
  }
}

export const isDesktop = typeof window !== 'undefined' && !!window.edith
export const platform: EdithBridge = window.edith ?? createWebBridge()

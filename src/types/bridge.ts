// Electron main process va renderer o'rtasidagi umumiy tiplar.
// Bu fayl ikkala tomonda ham import qilinadi — faqat tiplar bo'lsin.

export type AvatarType = 'procedural' | 'glb' | 'vrm'

export interface AvatarConfig {
  type: AvatarType
  /** .glb / .vrm fayl yo'li (desktop) yoki URL (web) */
  path?: string
  scale: number
  offsetY: number
  rotationY: number
  /**
   * GLB modellar uchun: emotsiya/og'iz nomi -> modeldagi morph target nomi.
   * Masalan { "mouthOpen": "jawOpen", "smile": "mouthSmile" }
   */
  morphMap?: Record<string, string>
  /** Asosiy neon rang (procedural bust uchun) */
  accentColor: string
}

export interface AppAllowEntry {
  name: string
  /** Bajariladigan fayl yo'li yoki buyruq nomi (masalan "code", "notepad.exe") */
  command: string
  args?: string[]
}

export interface Settings {
  geminiApiKey: string
  model: string
  ttsModel: string
  ttsEngine: 'gemini' | 'browser' | 'off'
  ttsVoice: string
  sttEngine: 'auto' | 'gemini-vad' | 'webspeech'
  language: string
  wakeWords: string[]
  alwaysListening: boolean
  micSensitivity: number
  followUpWindowMs: number
  userName: string
  avatar: AvatarConfig
  allowedApps: AppAllowEntry[]
  trustedDomains: string[]
  windowWidth: number
  windowHeight: number
  showChatBubble: boolean
}

export type MemoryCategory = 'fact' | 'preference' | 'project' | 'person' | 'other'

export interface MemoryItem {
  id: string
  text: string
  category: MemoryCategory
  tags: string[]
  importance: number // 1..5
  createdAt: number
  lastUsedAt: number
}

export interface Note {
  id: string
  text: string
  kind: 'note' | 'reminder' | 'task'
  dueAt?: number
  done: boolean
  createdAt: number
}

export interface SystemInfo {
  now: string
  isoTime: string
  timezone: string
  platform: string
  osRelease: string
  hostname: string
  uptimeHours: number
  cpuModel: string
  cpuCount: number
  loadAvg: number[]
  totalMemGB: number
  freeMemGB: number
  appVersion: string
}

export interface OpenRequest {
  target: string
  kind: 'url' | 'app'
}

export interface OpenResult {
  ok: boolean
  message: string
}

/** Preload orqali `window.edith` sifatida renderer'ga beriladigan API */
export interface EdithBridge {
  isElectron: true
  getSettings(): Promise<Settings>
  saveSettings(patch: Partial<Settings>): Promise<Settings>
  getApiKey(): Promise<string>

  memoryList(): Promise<MemoryItem[]>
  memorySave(items: MemoryItem[]): Promise<void>
  notesList(): Promise<Note[]>
  notesSave(items: Note[]): Promise<void>

  captureScreen(): Promise<string> // data:image/png;base64,...
  systemInfo(): Promise<SystemInfo>
  open(req: OpenRequest): Promise<OpenResult>
  pickModelFile(): Promise<string | null>
  readFile(path: string): Promise<ArrayBuffer>

  setIgnoreMouse(ignore: boolean): void
  /** Oynani kursor bilan birga sudrashni boshlash (main process kursorni kuzatadi) */
  startDrag(): void
  stopDrag(): void
  resizeBy(delta: number): void
  openSettings(): void
  hideWindow(): void

  on(channel: BridgeEvent, cb: (...args: unknown[]) => void): () => void
}

export type BridgeEvent = 'settings-changed' | 'hotkey-wake' | 'memory-changed' | 'notes-changed' | 'cursor'

/** 'cursor' hodisasi: kursorning oyna (bosh) markaziga nisbatan normallashtirilgan holati */
export interface CursorEvent {
  nx: number
  ny: number
}

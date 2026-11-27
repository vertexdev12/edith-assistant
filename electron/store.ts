// Lokal JSON fayl ombori: settings.json, memory.json, notes.json
// Hammasi app.getPath('userData') ichida saqlanadi.
import { app } from 'electron'
import fs from 'node:fs'
import path from 'node:path'
import { DEFAULT_SETTINGS } from '../src/config/defaults'
import type { MemoryItem, Note, Settings } from '../src/types/bridge'

function filePath(name: string) {
  return path.join(app.getPath('userData'), name)
}

function readJson<T>(name: string, fallback: T): T {
  try {
    const raw = fs.readFileSync(filePath(name), 'utf-8')
    return JSON.parse(raw) as T
  } catch {
    return fallback
  }
}

function writeJson(name: string, data: unknown) {
  const target = filePath(name)
  fs.mkdirSync(path.dirname(target), { recursive: true })
  // Atomik yozish: avval vaqtinchalik faylga, keyin rename
  const tmp = `${target}.tmp`
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2), 'utf-8')
  fs.renameSync(tmp, target)
}

export function loadSettings(): Settings {
  const saved = readJson<Partial<Settings>>('settings.json', {})
  return {
    ...DEFAULT_SETTINGS,
    ...saved,
    avatar: { ...DEFAULT_SETTINGS.avatar, ...(saved.avatar ?? {}) },
  }
}

export function saveSettings(patch: Partial<Settings>): Settings {
  const current = loadSettings()
  const next: Settings = {
    ...current,
    ...patch,
    avatar: { ...current.avatar, ...(patch.avatar ?? {}) },
  }
  writeJson('settings.json', next)
  return next
}

/** API kalit: avval sozlamalardan, bo'lmasa .env (GEMINI_API_KEY) dan */
export function resolveApiKey(): string {
  const fromSettings = loadSettings().geminiApiKey?.trim()
  return fromSettings || process.env.GEMINI_API_KEY?.trim() || ''
}

export const loadMemory = () => readJson<MemoryItem[]>('memory.json', [])
export const saveMemory = (items: MemoryItem[]) => writeJson('memory.json', items)
export const loadNotes = () => readJson<Note[]>('notes.json', [])
export const saveNotes = (items: Note[]) => writeJson('notes.json', items)

/** Renderer'ga yuboriladigan sozlamalar — API kalit hech qachon to'liq chiqmaydi */
export function publicSettings(s: Settings): Settings {
  const key = s.geminiApiKey
  return { ...s, geminiApiKey: key ? `••••${key.slice(-4)}` : '' }
}

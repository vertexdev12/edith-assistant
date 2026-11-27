// Global holat: state machine, emotsiya, HUD, chat pufakchasi, tasdiq so'rovlari.
import { create } from 'zustand'
import type { Emotion } from '../config/defaults'
import type { Settings } from '../types/bridge'

export type AssistantState = 'idle' | 'listening' | 'thinking' | 'speaking' | 'acting'

/** Ruxsat etilgan o'tishlar — tasodifiy/noto'g'ri holatlarning oldini oladi */
const TRANSITIONS: Record<AssistantState, AssistantState[]> = {
  idle: ['listening', 'thinking', 'speaking', 'acting'],
  listening: ['idle', 'thinking', 'speaking', 'acting'],
  thinking: ['idle', 'speaking', 'acting', 'listening'],
  acting: ['thinking', 'speaking', 'idle', 'listening'],
  speaking: ['idle', 'listening', 'thinking', 'acting'],
}

export interface HudEntry {
  id: string
  tool: string
  label: string
  status: 'running' | 'done' | 'error' | 'cancelled'
  detail?: string
  at: number
}

export interface ConfirmRequest {
  id: string
  title: string
  detail: string
  resolve: (ok: boolean) => void
}

interface AssistantStore {
  state: AssistantState
  emotion: Emotion
  /** 0..1 — ovoz amplitudasi (lab-sinxron va energiya uchun) */
  audioLevel: number
  micLevel: number
  awake: boolean
  micEnabled: boolean
  bubble: { role: 'user' | 'assistant'; text: string } | null
  hud: HudEntry[]
  confirm: ConfirmRequest | null
  error: string | null
  settings: Settings | null

  setState: (s: AssistantState) => void
  setEmotion: (e: Emotion) => void
  setAudioLevel: (v: number) => void
  setMicLevel: (v: number) => void
  setAwake: (v: boolean) => void
  setMicEnabled: (v: boolean) => void
  showBubble: (role: 'user' | 'assistant', text: string) => void
  clearBubble: () => void
  hudStart: (tool: string, label: string) => string
  hudFinish: (id: string, status: HudEntry['status'], detail?: string) => void
  askConfirm: (title: string, detail: string) => Promise<boolean>
  setError: (e: string | null) => void
  setSettings: (s: Settings) => void
}

export const useAssistant = create<AssistantStore>((set, get) => ({
  state: 'idle',
  emotion: 'neutral',
  audioLevel: 0,
  micLevel: 0,
  awake: false,
  micEnabled: true,
  bubble: null,
  hud: [],
  confirm: null,
  error: null,
  settings: null,

  setState: (s) => {
    const cur = get().state
    if (cur === s) return
    if (!TRANSITIONS[cur].includes(s)) {
      console.warn(`[state] ruxsat etilmagan o'tish: ${cur} -> ${s}`)
      return
    }
    set({ state: s })
  },
  setEmotion: (emotion) => set({ emotion }),
  setAudioLevel: (audioLevel) => set({ audioLevel }),
  setMicLevel: (micLevel) => set({ micLevel }),
  setAwake: (awake) => set({ awake }),
  setMicEnabled: (micEnabled) => set({ micEnabled }),
  showBubble: (role, text) => set({ bubble: { role, text } }),
  clearBubble: () => set({ bubble: null }),

  hudStart: (tool, label) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`
    set((st) => ({ hud: [...st.hud.slice(-3), { id, tool, label, status: 'running', at: Date.now() }] }))
    return id
  },
  hudFinish: (id, status, detail) => {
    set((st) => ({ hud: st.hud.map((h) => (h.id === id ? { ...h, status, detail } : h)) }))
    // Bir necha soniyadan keyin HUD'dan olib tashlaymiz
    setTimeout(() => set((st) => ({ hud: st.hud.filter((h) => h.id !== id) })), 6000)
  },

  askConfirm: (title, detail) =>
    new Promise<boolean>((resolve) => {
      const id = `${Date.now()}`
      // Javob berilmasa 30 soniyadan so'ng avtomatik rad etiladi
      const timer = setTimeout(() => finish(false), 30000)
      const finish = (ok: boolean) => {
        clearTimeout(timer)
        if (get().confirm?.id === id) set({ confirm: null })
        resolve(ok)
      }
      set({ confirm: { id, title, detail, resolve: finish } })
    }),

  setError: (error) => set({ error }),
  setSettings: (settings) => set({ settings }),
}))

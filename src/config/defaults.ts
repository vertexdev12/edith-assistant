import type { Settings } from '../types/bridge'

export const DEFAULT_SETTINGS: Settings = {
  geminiApiKey: '',
  model: 'gemini-2.5-flash',
  ttsModel: 'gemini-2.5-flash-preview-tts',
  ttsEngine: 'gemini',
  ttsVoice: 'Kore',
  sttEngine: 'auto',
  language: 'uz-UZ',
  wakeWords: ['hey friday', 'hi friday', 'friday', 'фрайдей', 'hey edith'],
  alwaysListening: true,
  micSensitivity: 0.5,
  followUpWindowMs: 12000,
  userName: '',
  avatar: {
    type: 'procedural',
    scale: 1,
    offsetY: 0,
    rotationY: 0,
    accentColor: '#3fd4ff',
  },
  allowedApps: [
    { name: 'vscode', command: 'code' },
    { name: 'calculator', command: (globalThis as { process?: { platform?: string } }).process?.platform === 'win32' ? 'calc.exe' : 'gnome-calculator' },
  ],
  trustedDomains: ['google.com', 'youtube.com', 'github.com', 'wikipedia.org', 'gmail.com', 'stackoverflow.com'],
  windowWidth: 420,
  windowHeight: 620,
  showChatBubble: true,
}

/** Gemini javobidan ajratiladigan emotsiyalar ro'yxati */
export const EMOTIONS = [
  'neutral',
  'playful',
  'confident',
  'thinking',
  'serious',
  'surprised',
  'explaining',
] as const
export type Emotion = (typeof EMOTIONS)[number]

/** Gemini'ga yuboriladigan qisqa kontekst hajmi */
export const CONTEXT_LIMITS = {
  recentTurns: 8,
  memoryFacts: 8,
  maxToolRounds: 5,
}

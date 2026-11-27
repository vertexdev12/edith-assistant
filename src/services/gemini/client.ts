// Gemini klienti. API kalit hech qachon kodda saqlanmaydi:
// desktop'da main process (.env yoki sozlamalar) dan, web'da sozlamalardan olinadi.
import { GoogleGenAI } from '@google/genai'
import { platform } from '../platform'

let cached: { key: string; ai: GoogleGenAI } | null = null

platform.on('settings-changed', () => (cached = null))

export class MissingApiKeyError extends Error {
  constructor() {
    super("Gemini API kaliti topilmadi. Sozlamalar oynasidan yoki .env (GEMINI_API_KEY) orqali kiriting.")
  }
}

export async function getGemini(): Promise<GoogleGenAI> {
  const key = (await platform.getApiKey()).trim()
  if (!key) throw new MissingApiKeyError()
  if (cached?.key === key) return cached.ai
  cached = { key, ai: new GoogleGenAI({ apiKey: key }) }
  return cached.ai
}

export function dataUrlToInline(dataUrl: string) {
  const m = dataUrl.match(/^data:([^;]+);base64,(.*)$/)
  if (!m) throw new Error('Noto‘g‘ri data URL')
  return { inlineData: { mimeType: m[1], data: m[2] } }
}

/** "Thinking"ni o'chirish faqat flash modellarda qo'llab-quvvatlanadi */
export function fastThinking(model: string) {
  return /flash/i.test(model) ? { thinkingConfig: { thinkingBudget: 0 } } : {}
}

// Gemini API xatolarini foydalanuvchiga tushunarli qisqa xabarga aylantirish.

export type GeminiErrorKind = 'quota' | 'auth' | 'model' | 'network' | 'other'

export interface GeminiErrorInfo {
  kind: GeminiErrorKind
  /** Qayta urinish mumkin bo'lgan vaqtgacha soniyalar (quota uchun) */
  retryAfterSec?: number
  message: string
}

function formatWait(sec: number) {
  const h = Math.floor(sec / 3600)
  const m = Math.ceil((sec % 3600) / 60)
  if (h > 0) return `${h} soat ${m} daqiqa`
  if (m > 0) return `${m} daqiqa`
  return `${Math.ceil(sec)} soniya`
}

export function parseGeminiError(e: unknown): GeminiErrorInfo {
  const raw = e instanceof Error ? e.message : String(e)

  if (/"code"\s*:\s*429|RESOURCE_EXHAUSTED|quota/i.test(raw)) {
    const delay = raw.match(/"retryDelay"\s*:\s*"(\d+(?:\.\d+)?)s"/)?.[1]
    const retryAfterSec = delay ? Number(delay) : 60
    const model = raw.match(/"model"\s*:\s*"([^"]+)"/)?.[1]
    const perDay = /PerDay|per day/i.test(raw)
    return {
      kind: 'quota',
      retryAfterSec,
      message:
        `Gemini limiti tugadi${model ? ` (${model})` : ''}: ${perDay ? 'bepul tarifning kunlik' : 'daqiqalik'} so‘rovlar soni oshib ketdi. ` +
        `Taxminan ${formatWait(retryAfterSec)}dan keyin qayta ishlaydi. ` +
        'Sozlamalarda boshqa modelni tanlang yoki Google AI Studio’da billingni yoqing.',
    }
  }
  if (/API_KEY_INVALID|API key not valid|"code"\s*:\s*(401|403)|PERMISSION_DENIED/i.test(raw)) {
    return { kind: 'auth', message: 'Gemini API kaliti noto‘g‘ri yoki ruxsati yo‘q. Sozlamalardan kalitni tekshiring.' }
  }
  if (/"code"\s*:\s*404|NOT_FOUND|is not found|not supported/i.test(raw)) {
    return { kind: 'model', message: 'Bunday model topilmadi yoki bu amalni qo‘llamaydi. Sozlamalarda model nomini tekshiring.' }
  }
  if (/Failed to fetch|NetworkError|ENOTFOUND|ECONNRESET|fetch failed/i.test(raw)) {
    return { kind: 'network', message: 'Internetga ulanib bo‘lmadi. Tarmoqni tekshiring.' }
  }
  const short = raw.match(/"message"\s*:\s*"([^"]{1,200})/)?.[1] ?? raw.slice(0, 200)
  return { kind: 'other', message: `Xatolik: ${short}` }
}

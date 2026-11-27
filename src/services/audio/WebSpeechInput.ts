// Brauzerning Web Speech API'si (Chrome/Edge). Electron'da odatda ishlamaydi
// (Google kaliti talab qilinadi), shuning uchun u yerda MicVad + Gemini STT ishlatiladi.

interface SpeechRecognitionLike extends EventTarget {
  lang: string
  continuous: boolean
  interimResults: boolean
  start(): void
  stop(): void
  abort(): void
  onresult: ((e: { resultIndex: number; results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }> }) => void) | null
  onspeechstart: (() => void) | null
  onerror: ((e: { error: string }) => void) | null
  onend: (() => void) | null
}

type Ctor = new () => SpeechRecognitionLike

export function getSpeechRecognitionCtor(): Ctor | null {
  const w = window as unknown as { SpeechRecognition?: Ctor; webkitSpeechRecognition?: Ctor }
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null
}

export class WebSpeechInput {
  private rec: SpeechRecognitionLike | null = null
  private active = false

  constructor(
    private lang: string,
    private handlers: {
      onSpeechStart: () => void
      onFinal: (text: string) => void
      onInterim?: (text: string) => void
      onFatal?: (error: string) => void
    },
  ) {}

  start() {
    const C = getSpeechRecognitionCtor()
    if (!C) throw new Error('Web Speech API mavjud emas')
    this.active = true
    const rec = new C()
    rec.lang = this.lang
    rec.continuous = true
    rec.interimResults = true
    let startedSpeech = false
    rec.onresult = (e) => {
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const r = e.results[i]
        const text = r[0].transcript.trim()
        if (!text) continue
        if (!startedSpeech) {
          startedSpeech = true
          this.handlers.onSpeechStart() // barge-in
        }
        if (r.isFinal) {
          startedSpeech = false
          this.handlers.onFinal(text)
        } else this.handlers.onInterim?.(text)
      }
    }
    rec.onerror = (e) => {
      if (e.error === 'not-allowed' || e.error === 'network' || e.error === 'service-not-allowed') {
        this.active = false
        this.handlers.onFatal?.(e.error)
      }
    }
    // Uzluksiz tinglash uchun avtomatik qayta ishga tushirish
    rec.onend = () => {
      if (this.active) setTimeout(() => this.active && rec.start(), 250)
    }
    rec.start()
    this.rec = rec
  }

  stop() {
    this.active = false
    this.rec?.abort()
    this.rec = null
  }
}

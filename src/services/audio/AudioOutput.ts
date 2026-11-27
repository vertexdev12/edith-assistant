// Ovoz chiqarish + AnalyserNode orqali real vaqtdagi amplituda (lab-sinxron uchun).
// Barge-in uchun stop() darhol ijroni to'xtatadi.
import { pcm16Base64ToFloat32 } from './wav'

type LevelListener = (level: number) => void

class AudioOutput {
  private ctx: AudioContext | null = null
  private analyser: AnalyserNode | null = null
  private source: AudioBufferSourceNode | null = null
  private raf = 0
  private finish: (() => void) | null = null
  private simulated = false
  private listeners = new Set<LevelListener>()

  get isPlaying() {
    return !!this.finish
  }

  onLevel(cb: LevelListener) {
    this.listeners.add(cb)
    return () => this.listeners.delete(cb)
  }

  private ensureCtx() {
    if (!this.ctx) {
      this.ctx = new AudioContext()
      this.analyser = this.ctx.createAnalyser()
      this.analyser.fftSize = 1024
      this.analyser.smoothingTimeConstant = 0.6
      this.analyser.connect(this.ctx.destination)
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume()
    return this.ctx
  }

  /** Gemini TTS chiqishi: PCM16 mono (standart 24kHz) */
  playPcm16(base64: string, sampleRate = 24000): Promise<void> {
    this.stop()
    const ctx = this.ensureCtx()
    const samples = pcm16Base64ToFloat32(base64)
    const buf = ctx.createBuffer(1, samples.length, sampleRate)
    buf.copyToChannel(samples as Float32Array<ArrayBuffer>, 0)
    const src = ctx.createBufferSource()
    src.buffer = buf
    src.connect(this.analyser!)
    this.source = src
    return new Promise<void>((resolve) => {
      this.finish = () => {
        this.finish = null
        resolve()
      }
      src.onended = () => this.cleanup()
      src.start()
      this.loop()
    })
  }

  /** Brauzer TTS (speechSynthesis) — real audio oqimi yo'q, amplituda simulyatsiya qilinadi */
  speakBrowser(text: string, lang: string): Promise<void> {
    this.stop()
    return new Promise<void>((resolve) => {
      if (!('speechSynthesis' in window)) return resolve()
      const u = new SpeechSynthesisUtterance(text)
      u.lang = lang
      const voice = speechSynthesis.getVoices().find((v) => v.lang.startsWith(lang.slice(0, 2)))
      if (voice) u.voice = voice
      u.rate = 1.05
      this.simulated = true
      this.finish = () => {
        this.finish = null
        resolve()
      }
      u.onend = u.onerror = () => this.cleanup()
      // So'z chegaralarida "og'iz" impulsi
      u.onboundary = () => this.emit(0.9)
      speechSynthesis.speak(u)
      this.loop()
    })
  }

  /** Barge-in: darhol to'xtatish */
  stop() {
    if (this.source) {
      try {
        this.source.onended = null
        this.source.stop()
      } catch {
        /* allaqachon to'xtagan */
      }
    }
    if (this.simulated && 'speechSynthesis' in window) speechSynthesis.cancel()
    this.cleanup()
  }

  private cleanup() {
    cancelAnimationFrame(this.raf)
    this.source?.disconnect()
    this.source = null
    this.simulated = false
    this.emit(0)
    this.finish?.()
  }

  private lastLevel = 0
  private loop = () => {
    let level: number
    if (this.simulated) {
      // Soxta, lekin tabiiy ko'rinadigan tebranish
      const t = performance.now() / 1000
      level = Math.max(0, this.lastLevel * 0.85, 0.25 + 0.2 * Math.sin(t * 17) * Math.sin(t * 5.3))
    } else if (this.analyser) {
      const data = new Float32Array(this.analyser.fftSize)
      this.analyser.getFloatTimeDomainData(data)
      let sum = 0
      for (const v of data) sum += v * v
      const rms = Math.sqrt(sum / data.length)
      level = Math.min(1, rms * 5)
    } else level = 0
    this.emit(level)
    if (this.finish) this.raf = requestAnimationFrame(this.loop)
  }

  private emit(level: number) {
    this.lastLevel = level
    this.listeners.forEach((l) => l(level))
  }
}

export const audioOutput = new AudioOutput()

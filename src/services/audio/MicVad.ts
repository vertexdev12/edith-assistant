// Mikrofon + oddiy energiya asosidagi VAD (Voice Activity Detection).
// Nutq segmentlarini ajratib, WAV sifatida qaytaradi (Gemini STT uchun).
// onSpeechStart — barge-in uchun juda tez chaqiriladi.
import { downsample, encodeWavBase64 } from './wav'

export interface MicVadOptions {
  /** 0..1 — yuqori qiymat = sezgirroq */
  sensitivity: number
  onSpeechStart: () => void
  onSpeechEnd: (wavBase64: string, durationMs: number) => void
  onLevel?: (level: number) => void
}

const TARGET_RATE = 16000
const FRAME = 2048
const PRE_ROLL_FRAMES = 6
const MIN_SPEECH_MS = 350
const MAX_SPEECH_MS = 15000
const SILENCE_MS = 750

export class MicVad {
  private stream: MediaStream | null = null
  private ctx: AudioContext | null = null
  private node: ScriptProcessorNode | null = null
  private noiseFloor = 0.01
  private speaking = false
  private speechFrames = 0
  private silenceMs = 0
  private chunks: Float32Array[] = []
  private preRoll: Float32Array[] = []
  /** Assistent gapirayotganda aks-sado (echo) tufayli chegarani oshiramiz */
  outputActive = false

  constructor(private opts: MicVadOptions) {}

  setSensitivity(v: number) {
    this.opts.sensitivity = v
  }

  async start() {
    if (this.stream) return
    this.stream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 },
    })
    this.ctx = new AudioContext()
    const src = this.ctx.createMediaStreamSource(this.stream)
    // ScriptProcessor eskirgan bo'lsa ham Electron/Chromium'da barqaror ishlaydi va CSP muammosiz
    this.node = this.ctx.createScriptProcessor(FRAME, 1, 1)
    this.node.onaudioprocess = (e) => this.process(e.inputBuffer.getChannelData(0))
    src.connect(this.node)
    // Ba'zi brauzerlarda processor ishlashi uchun chiqishga ulanishi kerak (ovozsiz)
    const mute = this.ctx.createGain()
    mute.gain.value = 0
    this.node.connect(mute).connect(this.ctx.destination)
  }

  stop() {
    this.node?.disconnect()
    this.stream?.getTracks().forEach((t) => t.stop())
    void this.ctx?.close()
    this.node = null
    this.stream = null
    this.ctx = null
    this.reset()
  }

  get running() {
    return !!this.stream
  }

  private reset() {
    this.speaking = false
    this.speechFrames = 0
    this.silenceMs = 0
    this.chunks = []
  }

  private process(input: Float32Array) {
    const frame = new Float32Array(input) // nusxa
    let sum = 0
    for (const v of frame) sum += v * v
    const rms = Math.sqrt(sum / frame.length)
    const frameMs = (frame.length / (this.ctx?.sampleRate ?? 48000)) * 1000
    this.opts.onLevel?.(Math.min(1, rms * 8))

    // Adaptiv shovqin darajasi (faqat jimlikda yangilanadi)
    if (!this.speaking) this.noiseFloor = this.noiseFloor * 0.97 + rms * 0.03
    const sens = Math.min(1, Math.max(0, this.opts.sensitivity))
    const base = 0.035 - sens * 0.025 // 0.01..0.035
    const factor = this.outputActive ? 4.5 : 2.6
    const threshold = Math.max(base, this.noiseFloor * factor) * (this.outputActive ? 1.8 : 1)
    const isVoice = rms > threshold

    if (!this.speaking) {
      this.preRoll.push(frame)
      if (this.preRoll.length > PRE_ROLL_FRAMES) this.preRoll.shift()
      this.speechFrames = isVoice ? this.speechFrames + 1 : 0
      if (this.speechFrames >= 2) {
        this.speaking = true
        this.silenceMs = 0
        this.chunks = [...this.preRoll]
        this.preRoll = []
        this.opts.onSpeechStart()
      }
      return
    }

    this.chunks.push(frame)
    this.silenceMs = isVoice ? 0 : this.silenceMs + frameMs
    const totalMs = this.chunks.length * frameMs
    if (this.silenceMs >= SILENCE_MS || totalMs >= MAX_SPEECH_MS) {
      const voicedMs = totalMs - this.silenceMs
      const chunks = this.chunks
      this.reset()
      if (voicedMs < MIN_SPEECH_MS) return
      const merged = new Float32Array(chunks.reduce((n, c) => n + c.length, 0))
      let off = 0
      for (const c of chunks) {
        merged.set(c, off)
        off += c.length
      }
      const pcm = downsample(merged, this.ctx?.sampleRate ?? 48000, TARGET_RATE)
      this.opts.onSpeechEnd(encodeWavBase64(pcm, TARGET_RATE), voicedMs)
    }
  }
}

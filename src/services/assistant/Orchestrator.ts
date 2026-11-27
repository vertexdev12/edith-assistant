// Orkestrator: ovoz kirishi -> wake word -> Gemini (tool'lar bilan) -> TTS -> 3D holat.
// State machine'ni boshqaradi va barge-in'ni amalga oshiradi.
import { useAssistant } from '../../state/assistantStore'
import type { Settings } from '../../types/bridge'
import { audioOutput } from '../audio/AudioOutput'
import { MicVad } from '../audio/MicVad'
import { randomAck, detectWakeWord } from '../audio/wakeWord'
import { getSpeechRecognitionCtor, WebSpeechInput } from '../audio/WebSpeechInput'
import { chat } from '../gemini/chat'
import { MissingApiKeyError } from '../gemini/client'
import { parseGeminiError } from '../gemini/errors'
import { synthesize, transcribe } from '../gemini/speech'
import { isDesktop, platform } from '../platform'
import { notesService } from '../memory/NotesService'

const store = () => useAssistant.getState()

class Orchestrator {
  private settings: Settings | null = null
  private vad: MicVad | null = null
  private webSpeech: WebSpeechInput | null = null
  /** Har bir yangi buyruq generatsiyasi — eski natijalarni e'tiborsiz qoldirish uchun */
  private generation = 0
  private abort: AbortController | null = null
  private sleepTimer = 0
  private ackCache = new Map<string, string>()
  private started = false
  /** Limit (429) tugaguncha Gemini'ga so'rov yubormaymiz — kvotani behuda yoqmaslik uchun */
  private quotaBlockedUntil = 0
  private ttsBlockedUntil = 0

  async init(settings: Settings) {
    this.settings = settings
    if (this.started) return this.restartInput()
    this.started = true

    audioOutput.onLevel((lvl) => store().setAudioLevel(lvl))
    notesService.onReminderDue = (n) => void this.announce(`Eslatma: ${n.text}`)
    void notesService.scheduleAll()
    platform.on('hotkey-wake', () => this.wake(true))

    if (settings.alwaysListening && store().micEnabled) await this.startInput()
  }

  updateSettings(settings: Settings) {
    const prev = this.settings
    this.settings = settings
    this.vad?.setSensitivity(settings.micSensitivity)
    if (prev && (prev.model !== settings.model || prev.geminiApiKey !== settings.geminiApiKey)) this.resetQuotaBlock()
    if (prev && prev.ttsModel !== settings.ttsModel) this.ttsBlockedUntil = 0
    if (prev && (prev.sttEngine !== settings.sttEngine || prev.alwaysListening !== settings.alwaysListening || prev.language !== settings.language)) {
      void this.restartInput()
    }
  }

  // ------------------------------------------------------------------ input

  private get engine(): 'gemini-vad' | 'webspeech' {
    const pref = this.settings?.sttEngine ?? 'auto'
    if (pref !== 'auto') return pref
    // Electron'da Web Speech ishlamaydi — Gemini STT; brauzerda bor bo'lsa Web Speech
    return !isDesktop && getSpeechRecognitionCtor() ? 'webspeech' : 'gemini-vad'
  }

  async startInput() {
    if (!this.settings) return
    try {
      if (this.engine === 'webspeech') {
        this.webSpeech = new WebSpeechInput(this.settings.language, {
          onSpeechStart: () => this.onSpeechStart(),
          onFinal: (text) => void this.onTranscript(text),
          onFatal: (err) => {
            store().setError(`Web Speech xatosi (${err}). Gemini STT'ga o'tyapman.`)
            this.webSpeech = null
            void this.startVad()
          },
        })
        this.webSpeech.start()
      } else {
        await this.startVad()
      }
    } catch (e) {
      store().setError(`Mikrofon ishga tushmadi: ${(e as Error).message}`)
      store().setMicEnabled(false)
    }
  }

  private async startVad() {
    if (!this.settings) return
    this.vad = new MicVad({
      sensitivity: this.settings.micSensitivity,
      onSpeechStart: () => this.onSpeechStart(),
      onSpeechEnd: (wav, ms) => void this.onUtterance(wav, ms),
      onLevel: (lvl) => store().setMicLevel(lvl),
    })
    await this.vad.start()
  }

  stopInput() {
    this.vad?.stop()
    this.vad = null
    this.webSpeech?.stop()
    this.webSpeech = null
    store().setMicLevel(0)
  }

  private async restartInput() {
    this.stopInput()
    if (this.settings?.alwaysListening && store().micEnabled) await this.startInput()
  }

  async toggleMic() {
    const enabled = !store().micEnabled
    store().setMicEnabled(enabled)
    if (enabled) await this.startInput()
    else this.stopInput()
  }

  // -------------------------------------------------------------- barge-in

  /** Foydalanuvchi gapira boshladi */
  private onSpeechStart() {
    const s = store()
    if (s.state === 'speaking' && audioOutput.isPlaying) {
      // BARGE-IN: joriy ovozni darhol to'xtatamiz va eski generatsiyani bekor qilamiz
      this.interrupt()
      s.setAwake(true)
      s.setState('listening')
    } else if (s.awake && s.state === 'idle') {
      s.setState('listening')
    }
    if (s.awake) this.clearSleepTimer()
  }

  interrupt() {
    this.generation++
    this.abort?.abort()
    this.abort = null
    audioOutput.stop()
    if (this.vad) this.vad.outputActive = false
  }

  // ------------------------------------------------------------ utterances

  private async onUtterance(wav: string, voicedMs: number) {
    if (!this.settings) return
    const gen = this.generation
    const awake = store().awake
    // Passiv rejimda faqat qisqa iboralar ("Hey FRIDAY, ..." ) transkripsiyaga yuboriladi.
    // Uzun suhbatlar, TV/musiqa va h.k. kvotani yeb qo'ymasligi uchun o'tkazib yuboriladi.
    if (!awake && voicedMs > 3500) return
    if (Date.now() < this.quotaBlockedUntil) {
      if (awake) this.showQuotaBlocked()
      return
    }
    if (awake) store().setState('thinking')
    let text = ''
    try {
      text = await transcribe(wav, this.settings)
    } catch (e) {
      if (awake) this.handleError(e)
      return
    }
    if (gen !== this.generation && !awake) return
    await this.onTranscript(text)
  }

  private async onTranscript(raw: string) {
    const text = raw.trim()
    const s = store()
    if (!text) {
      if (s.awake) {
        if (s.state === 'thinking') s.setState('listening')
        this.armSleepTimer() // shovqin bo'lsa ham follow-up oynasi qayta boshlanadi
      }
      return
    }
    const { matched, rest } = detectWakeWord(text, this.settings?.wakeWords ?? [])
    if (!s.awake) {
      if (!matched) return // passiv rejim: chaqiruvsiz gaplar e'tiborsiz
      if (rest.length > 2) {
        s.setAwake(true)
        return this.handleCommand(rest)
      }
      return this.wake(false)
    }
    await this.handleCommand(matched && rest.length > 2 ? rest : text)
  }

  /** "Hey FRIDAY" yoki hotkey */
  async wake(fromHotkey: boolean) {
    const s = store()
    this.interrupt()
    s.setAwake(true)
    s.setState('listening')
    s.setEmotion('playful')
    if (fromHotkey && !this.vad?.running && !this.webSpeech) await this.startInput()
    await this.speak(randomAck(), { ack: true })
    this.armSleepTimer()
  }

  // --------------------------------------------------------------- command

  /** Matnli buyruq (ovozdan yoki yozuv maydonidan) */
  async handleCommand(text: string) {
    if (!this.settings) return
    const s = store()
    if (Date.now() < this.quotaBlockedUntil) {
      s.showBubble('user', text)
      return this.showQuotaBlocked()
    }
    this.interrupt()
    const gen = this.generation
    this.clearSleepTimer()
    s.setAwake(true)
    s.showBubble('user', text)
    s.setError(null)
    s.setState('thinking')
    s.setEmotion('thinking')

    const abort = new AbortController()
    this.abort = abort
    try {
      const res = await chat(
        text,
        this.settings,
        {
          onStart: (tool, args) => {
            if (gen !== this.generation) return
            store().setState('acting')
            return store().hudStart(tool.name, tool.hudLabel?.(args as never) ?? tool.name)
          },
          onFinish: (token, result) => {
            if (token) store().hudFinish(token, result.ok ? 'done' : result.error === 'Foydalanuvchi rad etdi' ? 'cancelled' : 'error', result.summary ?? result.error)
            if (gen === this.generation) store().setState('thinking')
          },
          confirm: (title, detail) => store().askConfirm(title, detail),
        },
        abort.signal,
      )
      if (gen !== this.generation) return // barge-in bo'lgan
      s.setEmotion(res.emotion)
      s.showBubble('assistant', res.text)
      await this.speak(res.text)
    } catch (e) {
      if ((e as Error).name === 'AbortError' || gen !== this.generation) return
      this.handleError(e)
    } finally {
      if (gen === this.generation) {
        this.abort = null
        this.afterTurn()
      }
    }
  }

  private async announce(text: string) {
    store().setAwake(true)
    store().setEmotion('confident')
    store().showBubble('assistant', text)
    await this.speak(text)
    this.afterTurn()
  }

  // ------------------------------------------------------------------- TTS

  private async speak(text: string, opts: { ack?: boolean } = {}) {
    const settings = this.settings
    if (!settings || settings.ttsEngine === 'off') return
    const gen = this.generation
    const spoken = text.length > 900 ? `${text.slice(0, 900)}…` : text

    let pcm: string | null = null
    if (settings.ttsEngine === 'gemini' && Date.now() >= this.ttsBlockedUntil) {
      try {
        pcm = opts.ack ? this.ackCache.get(spoken) ?? null : null
        if (!pcm) {
          const abort = new AbortController()
          if (!opts.ack) this.abort = abort
          pcm = await synthesize(spoken, settings, abort.signal)
          if (pcm && opts.ack) this.ackCache.set(spoken, pcm)
        }
      } catch (e) {
        if ((e as Error).name === 'AbortError') return
        const info = parseGeminiError(e)
        // TTS limiti tugasa — vaqtincha faqat brauzer/tizim TTS ishlatamiz
        if (info.kind === 'quota') this.ttsBlockedUntil = Date.now() + (info.retryAfterSec ?? 60) * 1000
        console.warn('[tts] Gemini TTS xatosi, brauzer TTS ishlatiladi:', info.message)
      }
    }
    if (gen !== this.generation) return

    store().setState('speaking')
    if (this.vad) this.vad.outputActive = true
    try {
      if (pcm) await audioOutput.playPcm16(pcm, 24000)
      else await audioOutput.speakBrowser(spoken, settings.language)
    } finally {
      if (this.vad) this.vad.outputActive = false
    }
    if (gen === this.generation && store().state === 'speaking') {
      store().setState(store().awake ? 'listening' : 'idle')
    }
  }

  // --------------------------------------------------------------- helpers

  private afterTurn() {
    const s = store()
    if (s.state !== 'speaking') s.setState(s.awake ? 'listening' : 'idle')
    // Emotsiyani asta-sekin neytralga qaytaramiz
    setTimeout(() => {
      if (store().state === 'listening' || store().state === 'idle') store().setEmotion('neutral')
    }, 4000)
    this.armSleepTimer()
  }

  /** Follow-up oynasi: bir muddat chaqiruvsiz ham tinglaydi, keyin uxlaydi */
  private armSleepTimer() {
    this.clearSleepTimer()
    const ms = this.settings?.followUpWindowMs ?? 12000
    this.sleepTimer = window.setTimeout(() => {
      const s = store()
      if (s.state === 'listening' || s.state === 'idle') {
        s.setAwake(false)
        s.setState('idle')
        s.clearBubble()
      }
    }, ms)
  }

  private clearSleepTimer() {
    clearTimeout(this.sleepTimer)
  }

  private handleError(e: unknown) {
    const s = store()
    console.error(e)
    let msg: string
    if (e instanceof MissingApiKeyError) msg = e.message
    else {
      const info = parseGeminiError(e)
      msg = info.message
      if (info.kind === 'quota') this.quotaBlockedUntil = Date.now() + (info.retryAfterSec ?? 60) * 1000
    }
    s.setError(msg)
    s.setEmotion('serious')
    s.setState(s.awake ? 'listening' : 'idle')
  }

  private showQuotaBlocked() {
    const s = store()
    const min = Math.ceil((this.quotaBlockedUntil - Date.now()) / 60000)
    s.setError(`Gemini limiti hali tiklanmadi (~${min} daqiqa qoldi). Sozlamalarda boshqa modelni tanlasangiz, darhol ishlaydi.`)
    s.setEmotion('serious')
    s.setState(s.awake ? 'listening' : 'idle')
  }

  /** Model yoki kalit o'zgarsa — blokni olib tashlaymiz (yangi model = yangi kvota) */
  resetQuotaBlock() {
    this.quotaBlockedUntil = 0
    this.ttsBlockedUntil = 0
  }

}

export const orchestrator = new Orchestrator()

// Gemini orqali: (1) ovozni matnga aylantirish (STT), (2) matnni ovozga (TTS).
import type { Settings } from '../../types/bridge'
import { fastThinking, getGemini } from './client'

/** WAV audio (base64) -> matn */
export async function transcribe(wavBase64: string, settings: Settings, signal?: AbortSignal): Promise<string> {
  const ai = await getGemini()
  const res = await ai.models.generateContent({
    model: settings.model,
    contents: [
      {
        role: 'user',
        parts: [
          { inlineData: { mimeType: 'audio/wav', data: wavBase64 } },
          {
            text:
              'Bu audiodagi nutqni so‘zma-so‘z yozib ber (transkripsiya). Faqat aytilgan matnni qaytar, ' +
              'izoh qo‘shma. Nutq bo‘lmasa yoki faqat shovqin bo‘lsa, bo‘sh qator qaytar. ' +
              `Asosiy til: ${settings.language}, lekin boshqa tilda bo‘lsa o‘sha tilda yoz.`,
          },
        ],
      },
    ],
    config: { temperature: 0, abortSignal: signal, ...fastThinking(settings.model) },
  })
  return (res.text ?? '').trim()
}

/** Matn -> PCM16 24kHz mono audio (base64). Xato bo'lsa null. */
export async function synthesize(text: string, settings: Settings, signal?: AbortSignal): Promise<string | null> {
  const ai = await getGemini()
  const res = await ai.models.generateContent({
    model: settings.ttsModel,
    contents: [{ role: 'user', parts: [{ text: `Say in a confident, warm, slightly playful tone: ${text}` }] }],
    config: {
      responseModalities: ['AUDIO'],
      speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: settings.ttsVoice } } },
      abortSignal: signal,
    },
  })
  return res.candidates?.[0]?.content?.parts?.find((p) => p.inlineData?.data)?.inlineData?.data ?? null
}

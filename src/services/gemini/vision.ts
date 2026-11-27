// Ekran rasmi + savolni Gemini'ga yuborish (multimodal).
import type { Settings } from '../../types/bridge'
import { dataUrlToInline, getGemini } from './client'

export async function analyzeImage(
  dataUrl: string,
  question: string,
  settings: Settings,
  signal?: AbortSignal,
): Promise<string> {
  const ai = await getGemini()
  const res = await ai.models.generateContent({
    model: settings.model,
    contents: [
      {
        role: 'user',
        parts: [
          dataUrlToInline(dataUrl),
          {
            text:
              `Bu foydalanuvchining hozirgi ekrani (assistent oynasi rasmda yo'q). Savol: ${question}\n` +
              'Aniq va qisqa javob ber: ekranda nima borligini, muhim matn/xatolarni va kerak bo‘lsa amaliy maslahatni yoz.',
          },
        ],
      },
    ],
    config: { abortSignal: signal, temperature: 0.3 },
  })
  return res.text ?? 'Ekrandan hech narsa ajrata olmadim.'
}

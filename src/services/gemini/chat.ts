// Gemini bilan suhbat + Function Calling sikli.
// Har so'rovda: system prompt (xarakter + dolzarb xotira) + so'nggi qisqa kontekst.
import type { Content, Part } from '@google/genai'
import { CONTEXT_LIMITS, type Emotion } from '../../config/defaults'
import { getFunctionDeclarations, runTool, type ToolHooks } from '../../tools/registry'
import type { ToolContext } from '../../tools/types'
import type { Settings } from '../../types/bridge'
import { memoryService } from '../memory/MemoryService'
import { notesService } from '../memory/NotesService'
import { platform } from '../platform'
import { fastThinking, getGemini } from './client'
import { extractEmotion } from './emotion'
import { buildSystemPrompt } from './systemPrompt'
import { analyzeImage } from './vision'

interface Turn {
  role: 'user' | 'model'
  text: string
}

/** Faqat matnli qisqa tarix — tool tafsilotlari saqlanmaydi (tokenlarni tejaydi) */
const history: Turn[] = []

export function clearHistory() {
  history.length = 0
}

export interface ChatResult {
  text: string
  emotion: Emotion
  usedTools: string[]
}

export async function chat(
  userText: string,
  settings: Settings,
  hooks: ToolHooks,
  signal?: AbortSignal,
): Promise<ChatResult> {
  const ai = await getGemini()
  const memories = await memoryService.relevantFor(userText, CONTEXT_LIMITS.memoryFacts)
  const systemInstruction = buildSystemPrompt(settings, memories)

  const recent = history.slice(-CONTEXT_LIMITS.recentTurns * 2)
  const contents: Content[] = [
    ...recent.map((t) => ({ role: t.role, parts: [{ text: t.text }] })),
    { role: 'user', parts: [{ text: userText }] },
  ]

  const ctx: ToolContext = {
    platform,
    memory: memoryService,
    notes: notesService,
    settings,
    analyzeImage: (img, q) => analyzeImage(img, q, settings, signal),
    userRequest: userText,
  }

  const usedTools: string[] = []
  let finalText = ''

  for (let round = 0; round <= CONTEXT_LIMITS.maxToolRounds; round++) {
    if (signal?.aborted) throw new DOMException('Aborted', 'AbortError')
    const res = await ai.models.generateContent({
      model: settings.model,
      contents,
      config: {
        systemInstruction,
        tools: [{ functionDeclarations: getFunctionDeclarations() }],
        temperature: 0.8,
        abortSignal: signal,
        // Tez javob uchun "thinking" ni minimal qilamiz (flash modellar uchun)
        ...fastThinking(settings.model),
      },
    })

    const calls = res.functionCalls ?? []
    if (!calls.length || round === CONTEXT_LIMITS.maxToolRounds) {
      finalText = res.text ?? ''
      break
    }

    // Model chaqiruvlarini (thought signature bilan birga) kontekstga qo'shamiz
    const modelContent = res.candidates?.[0]?.content
    if (modelContent) contents.push(modelContent)

    const responses: Part[] = []
    for (const call of calls) {
      const name = call.name ?? ''
      usedTools.push(name)
      const result = await runTool(name, (call.args ?? {}) as Record<string, unknown>, ctx, hooks)
      responses.push({
        functionResponse: {
          id: call.id,
          name,
          response: result.ok ? { output: result.data ?? result.summary ?? 'ok' } : { error: result.error },
        },
      })
    }
    contents.push({ role: 'user', parts: responses })
  }

  const { text, emotion } = extractEmotion(finalText || '[[emotion:thinking]] Hmm, javob bo‘sh chiqdi. Yana bir bor so‘rab ko‘ring.')

  history.push({ role: 'user', text: userText }, { role: 'model', text })
  if (history.length > CONTEXT_LIMITS.recentTurns * 4) history.splice(0, history.length - CONTEXT_LIMITS.recentTurns * 2)

  return { text, emotion, usedTools }
}

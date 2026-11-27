// Barcha tool'lar uchun yagona interfeys.
// Yangi tool qo'shish: shu interfeysni amalga oshiruvchi fayl yozing va
// registry.ts dagi TOOLS ro'yxatiga qo'shing. Boshqa hech narsa o'zgarmaydi.
import type { memoryService } from '../services/memory/MemoryService'
import type { notesService } from '../services/memory/NotesService'
import type { platform } from '../services/platform'
import type { Settings } from '../types/bridge'

/** JSON Schema (Gemini `parametersJsonSchema` sifatida yuboriladi) */
export interface JsonSchema {
  type: 'object'
  properties: Record<string, Record<string, unknown>>
  required?: string[]
}

export interface ToolContext {
  platform: typeof platform
  memory: typeof memoryService
  notes: typeof notesService
  settings: Settings
  /** Rasm + savolni Gemini vision'ga yuborish */
  analyzeImage: (dataUrl: string, question: string) => Promise<string>
  /** Foydalanuvchi so'rovining asl matni */
  userRequest: string
}

export interface ToolResult {
  ok: boolean
  /** Gemini'ga qaytariladigan ma'lumot */
  data?: unknown
  error?: string
  /** HUD'da ko'rsatiladigan qisqa izoh */
  summary?: string
}

export interface Tool<Args = Record<string, unknown>> {
  name: string
  description: string
  parametersSchema: JsonSchema
  /**
   * Tasdiq kerakmi? Boolean yoki argumentlarga qarab qaror qiluvchi funksiya
   * (masalan: ishonchli domen — tasdiqsiz, noma'lum dastur — tasdiq bilan).
   */
  requiresConfirmation: boolean | ((args: Args, ctx: ToolContext) => boolean)
  /** HUD'da ko'rinadigan matn */
  hudLabel?: (args: Args) => string
  execute(args: Args, ctx: ToolContext): Promise<ToolResult>
}

/** Tiplarni saqlagan holda tool e'lon qilish yordamchisi */
export function defineTool<Args>(tool: Tool<Args>): Tool<Args> {
  return tool
}

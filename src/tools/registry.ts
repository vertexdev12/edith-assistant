// Markaziy Tool Registry.
// Gemini FunctionDeclaration'lari va tool ijrosi avtomatik shu yerdan olinadi.
// YANGI TOOL QO'SHISH: faylini yozing -> import qiling -> TOOLS ga qo'shing. Tamom.
import type { FunctionDeclaration } from '@google/genai'
import { captureScreenTool } from './captureScreen'
import { memoryTool } from './memory'
import { notesTool } from './notes'
import { openUrlOrAppTool } from './openUrlOrApp'
import { systemInfoTool } from './systemInfo'
import type { Tool, ToolContext, ToolResult } from './types'

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const TOOLS: Tool<any>[] = [
  captureScreenTool,
  systemInfoTool,
  openUrlOrAppTool,
  notesTool,
  memoryTool,
]

const byName = new Map(TOOLS.map((t) => [t.name, t]))

export function getTool(name: string) {
  return byName.get(name)
}

/** Gemini `tools: [{ functionDeclarations }]` uchun */
export function getFunctionDeclarations(): FunctionDeclaration[] {
  return TOOLS.map((t) => ({
    name: t.name,
    description: t.description,
    parametersJsonSchema: t.parametersSchema,
  }))
}

export interface ToolHooks {
  onStart?: (tool: Tool, args: Record<string, unknown>) => string | void
  onFinish?: (token: string | void, result: ToolResult) => void
  confirm: (title: string, detail: string) => Promise<boolean>
}

/** Tool'ni xavfsiz ishga tushiradi: tasdiq, xatolarni ushlash, HUD hook'lari */
export async function runTool(
  name: string,
  args: Record<string, unknown>,
  ctx: ToolContext,
  hooks: ToolHooks,
): Promise<ToolResult> {
  const tool = getTool(name)
  if (!tool) return { ok: false, error: `Noma'lum tool: ${name}` }

  const needsConfirm =
    typeof tool.requiresConfirmation === 'function'
      ? tool.requiresConfirmation(args, ctx)
      : tool.requiresConfirmation

  const token = hooks.onStart?.(tool, args)
  try {
    if (needsConfirm) {
      const label = tool.hudLabel?.(args) ?? tool.name
      const ok = await hooks.confirm(label, JSON.stringify(args, null, 1))
      if (!ok) {
        const res: ToolResult = { ok: false, error: 'Foydalanuvchi rad etdi', summary: 'Bekor qilindi' }
        hooks.onFinish?.(token, res)
        return res
      }
    }
    const res = await tool.execute(args, ctx)
    hooks.onFinish?.(token, res)
    return res
  } catch (e) {
    const res: ToolResult = { ok: false, error: (e as Error).message ?? String(e) }
    hooks.onFinish?.(token, res)
    return res
  }
}

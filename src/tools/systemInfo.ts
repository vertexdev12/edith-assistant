import { defineTool } from './types'

export const systemInfoTool = defineTool<Record<string, never>>({
  name: 'get_system_info',
  description:
    "Joriy vaqt, sana, vaqt zonasi va tizim holati (OS, CPU, xotira, uptime) haqida ma'lumot qaytaradi.",
  parametersSchema: { type: 'object', properties: {} },
  requiresConfirmation: false,
  hudLabel: () => 'Tizim holatini tekshiryapman…',
  async execute(_args, ctx) {
    const info = await ctx.platform.systemInfo()
    return { ok: true, data: info, summary: info.now }
  },
})

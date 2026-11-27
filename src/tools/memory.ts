import type { MemoryCategory } from '../types/bridge'
import { defineTool } from './types'

type Args = {
  action: 'save' | 'search' | 'list' | 'delete'
  text?: string
  query?: string
  id?: string
  category?: MemoryCategory
  tags?: string[]
  importance?: number
}

export const memoryTool = defineTool<Args>({
  name: 'manage_memory',
  description:
    "Uzoq muddatli xotira. Foydalanuvchi 'buni eslab qol' desa yoki muhim shaxsiy fakt, afzallik, loyiha haqida aytsa — save. " +
    "Oldingi ma'lumotni topish — search; hammasini ko'rish — list; 'buni unut' desa — delete (id yoki matn bo'yicha).",
  parametersSchema: {
    type: 'object',
    properties: {
      action: { type: 'string', enum: ['save', 'search', 'list', 'delete'] },
      text: { type: 'string', description: 'Saqlanadigan fakt — qisqa, uchinchi shaxsda: "Foydalanuvchi qahvani shakarsiz ichadi"' },
      query: { type: 'string', description: 'search/delete uchun qidiruv matni' },
      id: { type: 'string', description: 'delete uchun aniq id' },
      category: { type: 'string', enum: ['fact', 'preference', 'project', 'person', 'other'] },
      tags: { type: 'array', items: { type: 'string' } },
      importance: { type: 'number', description: '1 (past) .. 5 (juda muhim)' },
    },
    required: ['action'],
  },
  requiresConfirmation: false,
  hudLabel: (a) => ({ save: 'Xotiraga yozyapman', search: 'Xotiradan qidiryapman', list: 'Xotira', delete: 'Xotiradan o‘chiryapman' })[a.action],
  async execute(args, ctx) {
    switch (args.action) {
      case 'save': {
        if (!args.text) return { ok: false, error: 'text kerak' }
        const item = await ctx.memory.add({ text: args.text, category: args.category, tags: args.tags, importance: args.importance })
        return { ok: true, data: item, summary: `Eslab qoldim: ${item.text}` }
      }
      case 'search': {
        const hits = await ctx.memory.search(args.query ?? args.text ?? '', 6)
        return { ok: true, data: hits.map((h) => ({ id: h.item.id, text: h.item.text, score: Math.round(h.score * 100) / 100 })), summary: `${hits.length} ta topildi` }
      }
      case 'list': {
        const all = await ctx.memory.list()
        return { ok: true, data: all.slice(0, 30).map((m) => ({ id: m.id, text: m.text, category: m.category })), summary: `${all.length} ta yozuv` }
      }
      case 'delete': {
        const target = args.id ?? args.query ?? args.text
        if (!target) return { ok: false, error: 'id yoki query kerak' }
        const removed = await ctx.memory.remove(target)
        return removed.length
          ? { ok: true, data: removed.map((r) => r.text), summary: `Unutdim: ${removed[0].text}` }
          : { ok: false, error: 'Mos yozuv topilmadi' }
      }
    }
  },
})

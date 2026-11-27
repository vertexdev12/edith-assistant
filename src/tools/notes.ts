import { defineTool } from './types'

type Args = {
  action: 'add' | 'list' | 'complete' | 'delete'
  text?: string
  kind?: 'note' | 'reminder' | 'task'
  /** ISO 8601 sana-vaqt yoki hozirdan boshlab daqiqalar */
  due_at?: string
  in_minutes?: number
  id?: string
}

export const notesTool = defineTool<Args>({
  name: 'manage_notes_or_reminders',
  description:
    "Tezkor eslatma, vazifa yoki vaqtli eslatma (reminder) qo'shish, ro'yxatini ko'rish, bajarilgan deb belgilash yoki o'chirish. " +
    "Vaqtli eslatma uchun due_at (ISO) yoki in_minutes bering — vaqti kelganda assistent ovoz bilan eslatadi.",
  parametersSchema: {
    type: 'object',
    properties: {
      action: { type: 'string', enum: ['add', 'list', 'complete', 'delete'] },
      text: { type: 'string', description: 'Eslatma matni (add uchun)' },
      kind: { type: 'string', enum: ['note', 'reminder', 'task'] },
      due_at: { type: 'string', description: 'ISO 8601 sana-vaqt, masalan 2026-11-27T18:30:00' },
      in_minutes: { type: 'number', description: 'Necha daqiqadan keyin eslatish' },
      id: { type: 'string', description: 'complete/delete uchun yozuv id si' },
    },
    required: ['action'],
  },
  requiresConfirmation: (a) => a.action === 'delete',
  hudLabel: (a) => ({ add: 'Eslatma saqlanmoqda', list: 'Eslatmalar', complete: 'Bajarildi', delete: 'O‘chirilmoqda' })[a.action],
  async execute(args, ctx) {
    switch (args.action) {
      case 'add': {
        if (!args.text) return { ok: false, error: 'text kerak' }
        let dueAt: number | undefined
        if (args.in_minutes) dueAt = Date.now() + args.in_minutes * 60_000
        else if (args.due_at) {
          const t = Date.parse(args.due_at)
          if (!Number.isNaN(t)) dueAt = t
        }
        const kind = args.kind ?? (dueAt ? 'reminder' : 'note')
        const note = await ctx.notes.add(args.text, kind, dueAt)
        return {
          ok: true,
          data: { ...note, dueAtLocal: dueAt ? new Date(dueAt).toLocaleString() : undefined },
          summary: `Saqlandi: ${note.text}`,
        }
      }
      case 'list': {
        const notes = (await ctx.notes.list()).filter((n) => !n.done).slice(0, 20)
        return {
          ok: true,
          data: notes.map((n) => ({ id: n.id, text: n.text, kind: n.kind, due: n.dueAt ? new Date(n.dueAt).toLocaleString() : null })),
          summary: `${notes.length} ta faol yozuv`,
        }
      }
      case 'complete': {
        if (!args.id) return { ok: false, error: 'id kerak' }
        const n = await ctx.notes.complete(args.id)
        return n ? { ok: true, data: n, summary: 'Bajarildi' } : { ok: false, error: 'Topilmadi' }
      }
      case 'delete': {
        if (!args.id) return { ok: false, error: 'id kerak' }
        await ctx.notes.remove(args.id)
        return { ok: true, summary: 'O‘chirildi' }
      }
    }
  },
})

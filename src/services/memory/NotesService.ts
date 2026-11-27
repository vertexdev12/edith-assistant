// Tezkor eslatmalar / vazifalar ombori.
import { platform } from '../platform'
import type { Note } from '../../types/bridge'

const uid = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`

class NotesService {
  private timers = new Map<string, number>()
  onReminderDue: ((note: Note) => void) | null = null

  async list() {
    return (await platform.notesList()).sort((a, b) => b.createdAt - a.createdAt)
  }

  async add(text: string, kind: Note['kind'] = 'note', dueAt?: number) {
    const note: Note = { id: uid(), text: text.trim(), kind, dueAt, done: false, createdAt: Date.now() }
    await platform.notesSave([...(await this.list()), note])
    this.schedule(note)
    return note
  }

  async complete(id: string) {
    const notes = await this.list()
    const n = notes.find((x) => x.id === id)
    if (!n) return null
    n.done = true
    await platform.notesSave(notes)
    return n
  }

  async remove(id: string) {
    const notes = await this.list()
    await platform.notesSave(notes.filter((n) => n.id !== id))
    const t = this.timers.get(id)
    if (t) clearTimeout(t)
  }

  /** Ilova ochilganda kelajakdagi eslatmalarni qayta rejalashtirish */
  async scheduleAll() {
    for (const n of await this.list()) this.schedule(n)
  }

  private schedule(note: Note) {
    if (!note.dueAt || note.done) return
    const delay = note.dueAt - Date.now()
    if (delay < 0 || delay > 2 ** 31 - 1) return
    const old = this.timers.get(note.id)
    if (old) clearTimeout(old)
    this.timers.set(
      note.id,
      window.setTimeout(() => this.onReminderDue?.(note), delay),
    )
  }
}

export const notesService = new NotesService()

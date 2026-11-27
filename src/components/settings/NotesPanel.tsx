import { useCallback, useEffect, useState } from 'react'
import { notesService } from '../../services/memory/NotesService'
import { platform } from '../../services/platform'
import type { Note } from '../../types/bridge'
import { Section } from './ui'

export function NotesPanel() {
  const [notes, setNotes] = useState<Note[]>([])
  const reload = useCallback(async () => setNotes(await notesService.list()), [])
  useEffect(() => {
    void reload()
    return platform.on('notes-changed', () => void reload())
  }, [reload])

  return (
    <Section title={`Eslatmalar va vazifalar (${notes.length})`} hint="Ovoz bilan: “Hey FRIDAY, 20 daqiqadan keyin choyni eslat”">
      <ul className="divide-y divide-white/5">
        {notes.map((n) => (
          <li key={n.id} className="flex items-start gap-3 py-2">
            <input type="checkbox" checked={n.done} onChange={async () => { await notesService.complete(n.id); void reload() }} />
            <div className="flex-1">
              <div className={`text-sm ${n.done ? 'text-slate-500 line-through' : ''}`}>{n.text}</div>
              <div className="text-[11px] text-slate-500">
                {n.kind}
                {n.dueAt ? ` · ${new Date(n.dueAt).toLocaleString()}` : ''}
              </div>
            </div>
            <button className="text-xs text-rose-300" onClick={async () => { await notesService.remove(n.id); void reload() }}>
              O‘chirish
            </button>
          </li>
        ))}
        {!notes.length && <li className="py-4 text-sm text-slate-500">Hozircha bo‘sh.</li>}
      </ul>
    </Section>
  )
}

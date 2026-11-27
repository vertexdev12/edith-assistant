// Xotirani ko'rish, qo'shish ("buni eslab qol"), qidirish va o'chirish.
import { useCallback, useEffect, useState } from 'react'
import { memoryService } from '../../services/memory/MemoryService'
import { platform } from '../../services/platform'
import type { MemoryCategory, MemoryItem } from '../../types/bridge'
import { Section } from './ui'

const CATS: MemoryCategory[] = ['fact', 'preference', 'project', 'person', 'other']

export function MemoryPanel() {
  const [items, setItems] = useState<MemoryItem[]>([])
  const [text, setText] = useState('')
  const [cat, setCat] = useState<MemoryCategory>('fact')
  const [q, setQ] = useState('')

  const reload = useCallback(async () => setItems(await memoryService.list()), [])
  useEffect(() => {
    void reload()
    return platform.on('memory-changed', () => void reload())
  }, [reload])

  const shown = q ? items.filter((m) => m.text.toLowerCase().includes(q.toLowerCase())) : items

  return (
    <>
      <Section title="Yangi xotira" hint="Yoki assistentga ovoz bilan ayting: “Hey FRIDAY, buni eslab qol: …”">
        <div className="flex gap-2">
          <input className="input flex-1" value={text} onChange={(e) => setText(e.target.value)} placeholder="Masalan: Men TypeScript’ni afzal ko‘raman" />
          <select className="input w-32" value={cat} onChange={(e) => setCat(e.target.value as MemoryCategory)}>
            {CATS.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
          <button
            className="btn btn-primary"
            onClick={async () => {
              if (!text.trim()) return
              await memoryService.add({ text, category: cat })
              setText('')
              void reload()
            }}
          >
            Qo‘shish
          </button>
        </div>
      </Section>

      <Section title={`Xotira (${items.length})`}>
        <div className="flex gap-2">
          <input className="input flex-1" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Qidirish…" />
          {items.length > 0 && (
            <button
              className="btn"
              onClick={async () => {
                if (confirm('Butun xotirani o‘chirasizmi?')) {
                  await memoryService.clear()
                  void reload()
                }
              }}
            >
              Hammasini o‘chirish
            </button>
          )}
        </div>
        <ul className="divide-y divide-white/5">
          {shown.map((m) => (
            <li key={m.id} className="flex items-start gap-3 py-2">
              <span className="mt-0.5 rounded bg-cyan-500/10 px-1.5 py-0.5 font-mono text-[10px] text-cyan-200">{m.category}</span>
              <div className="flex-1">
                <div className="text-sm">{m.text}</div>
                <div className="text-[11px] text-slate-500">
                  {new Date(m.createdAt).toLocaleString()} · muhimlik {m.importance}/5
                </div>
              </div>
              <button
                className="text-xs text-rose-300 hover:text-rose-200"
                onClick={async () => {
                  await memoryService.remove(m.id)
                  void reload()
                }}
              >
                O‘chirish
              </button>
            </li>
          ))}
          {!shown.length && <li className="py-4 text-sm text-slate-500">Hozircha bo‘sh.</li>}
        </ul>
      </Section>
    </>
  )
}

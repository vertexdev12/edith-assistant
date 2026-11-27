import type { ReactNode } from 'react'

export function Section({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <section className="rounded-xl border border-cyan-500/15 bg-white/[0.02] p-4">
      <h2 className="mb-1 text-sm font-semibold uppercase tracking-wider text-cyan-200/80">{title}</h2>
      {hint && <p className="mb-3 text-xs text-slate-400">{hint}</p>}
      <div className="space-y-3">{children}</div>
    </section>
  )
}

export function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs text-slate-300">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-[11px] text-slate-500">{hint}</span>}
    </label>
  )
}

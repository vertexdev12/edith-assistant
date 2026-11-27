// Ixcham shaffof HUD: holat indikatori, tool jarayonlari, xatolar.
import { useAssistant, type AssistantState } from '../../state/assistantStore'

const STATE_LABEL: Record<AssistantState, string> = {
  idle: 'Kutish',
  listening: 'Eshityapman',
  thinking: 'O‘ylayapman',
  speaking: 'Gapiryapman',
  acting: 'Bajaryapman',
}

const STATE_COLOR: Record<AssistantState, string> = {
  idle: 'bg-slate-400',
  listening: 'bg-cyan-300 animate-pulse',
  thinking: 'bg-violet-300 animate-pulse',
  speaking: 'bg-cyan-400',
  acting: 'bg-amber-300 animate-pulse',
}

export function Hud() {
  const state = useAssistant((s) => s.state)
  const awake = useAssistant((s) => s.awake)
  const micLevel = useAssistant((s) => s.micLevel)
  const micEnabled = useAssistant((s) => s.micEnabled)
  const hud = useAssistant((s) => s.hud)
  const error = useAssistant((s) => s.error)
  const setError = useAssistant((s) => s.setError)

  return (
    <div className="pointer-events-none absolute left-3 right-3 top-3 flex flex-col gap-1.5">
      <div className="hud-glass flex items-center gap-2 self-start px-2.5 py-1 text-[11px] tracking-wide">
        <span className={`h-2 w-2 rounded-full ${STATE_COLOR[state]}`} />
        <span className="font-semibold text-cyan-100">E.D.I.T.H.</span>
        <span className="text-cyan-200/70">{STATE_LABEL[state]}</span>
        {!awake && micEnabled && <span className="text-cyan-200/40">· “Hey FRIDAY”</span>}
        {micEnabled && (
          <span className="ml-1 flex h-3 items-end gap-[2px]">
            {[0.15, 0.35, 0.6].map((t) => (
              <span key={t} className={`w-[3px] rounded-sm ${micLevel > t ? 'bg-cyan-300' : 'bg-cyan-900'}`} style={{ height: `${(t + 0.4) * 8}px` }} />
            ))}
          </span>
        )}
      </div>

      {hud.map((h) => (
        <div key={h.id} className="hud-glass flex items-center gap-2 self-start px-2.5 py-1 text-[11px]">
          <span
            className={
              h.status === 'running'
                ? 'h-3 w-3 animate-spin rounded-full border-2 border-amber-300 border-t-transparent'
                : h.status === 'done'
                  ? 'text-emerald-300'
                  : 'text-rose-300'
            }
          >
            {h.status === 'done' ? '✓' : h.status === 'running' ? '' : '✕'}
          </span>
          <span className="font-mono text-amber-200/80">{h.tool}</span>
          <span className="max-w-[220px] truncate text-cyan-50/80">{h.detail ?? h.label}</span>
        </div>
      ))}

      {error && (
        <button
          data-interactive
          onClick={() => setError(null)}
          className="hud-glass pointer-events-auto line-clamp-4 max-w-[480px] self-start border-rose-400/40 px-2.5 py-1 text-left text-[11px] text-rose-200"
          title={`${error}\n\n(Yopish uchun bosing)`}
        >
          ⚠ {error}
        </button>
      )}
    </div>
  )
}

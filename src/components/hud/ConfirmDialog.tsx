// Xavfli tool'lar uchun tasdiq oynachasi.
import { useAssistant } from '../../state/assistantStore'

export function ConfirmDialog() {
  const confirm = useAssistant((s) => s.confirm)
  if (!confirm) return null
  return (
    <div className="absolute inset-x-3 top-1/3 flex justify-center">
      <div data-interactive className="hud-glass w-full max-w-xs border-amber-300/50 p-3 text-[12px] text-cyan-50">
        <div className="mb-1 font-semibold text-amber-200">Tasdiqlaysizmi?</div>
        <div className="mb-1">{confirm.title}</div>
        <pre className="mb-2 max-h-24 overflow-auto whitespace-pre-wrap rounded bg-black/40 p-1.5 font-mono text-[10px] text-cyan-200/70">
          {confirm.detail}
        </pre>
        <div className="flex justify-end gap-2">
          <button className="btn" onClick={() => confirm.resolve(false)}>
            Yo‘q
          </button>
          <button className="btn btn-primary" onClick={() => confirm.resolve(true)} autoFocus>
            Ha, bajar
          </button>
        </div>
      </div>
    </div>
  )
}

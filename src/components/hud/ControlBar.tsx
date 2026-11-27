// Pastki boshqaruv paneli: mikrofon, matnli buyruq, sozlamalar, yashirish.
// Faqat kursor oyna ustida bo'lganda ko'rinadi.
import { useState } from 'react'
import { orchestrator } from '../../services/assistant/Orchestrator'
import { platform, isDesktop } from '../../services/platform'
import { useAssistant } from '../../state/assistantStore'

export function ControlBar() {
  const [text, setText] = useState('')
  const micEnabled = useAssistant((s) => s.micEnabled)
  const state = useAssistant((s) => s.state)

  const submit = () => {
    const t = text.trim()
    if (!t) return
    setText('')
    void orchestrator.handleCommand(t)
  }

  return (
    <div className="control-bar absolute bottom-3 left-3 right-3">
      <div data-interactive className="hud-glass flex items-center gap-1.5 p-1.5">
        <button
          className={`icon-btn ${micEnabled ? 'text-cyan-300' : 'text-slate-500'}`}
          title={micEnabled ? 'Mikrofonni o‘chirish' : 'Mikrofonni yoqish'}
          onClick={() => void orchestrator.toggleMic()}
        >
          {micEnabled ? '🎙' : '🔇'}
        </button>
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && submit()}
          placeholder="Buyruq yozing yoki “Hey FRIDAY” deng…"
          className="min-w-0 flex-1 bg-transparent px-1 text-[12px] text-cyan-50 placeholder:text-cyan-200/40 focus:outline-none"
        />
        {(state === 'speaking' || state === 'thinking' || state === 'acting') && (
          <button className="icon-btn text-rose-300" title="To‘xtatish" onClick={() => orchestrator.interrupt()}>
            ■
          </button>
        )}
        <button className="icon-btn" title="Sozlamalar va xotira" onClick={() => platform.openSettings()}>
          ⚙
        </button>
        {isDesktop && (
          <button className="icon-btn" title="Yashirish (tray’dan qaytariladi)" onClick={() => platform.hideWindow()}>
            ▾
          </button>
        )}
      </div>
    </div>
  )
}

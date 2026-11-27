import { useAssistant } from '../../state/assistantStore'

export function ChatBubble() {
  const bubble = useAssistant((s) => s.bubble)
  const show = useAssistant((s) => s.settings?.showChatBubble ?? true)
  if (!bubble || !show) return null
  const isUser = bubble.role === 'user'
  return (
    <div className="pointer-events-none absolute bottom-16 left-3 right-3 flex justify-center">
      <div
        data-interactive
        className={`hud-glass pointer-events-auto max-h-36 max-w-full overflow-y-auto px-3 py-2 text-[13px] leading-snug ${
          isUser ? 'text-cyan-100/70 italic' : 'text-cyan-50'
        }`}
      >
        {isUser ? `“${bubble.text}”` : bubble.text}
      </div>
    </div>
  )
}

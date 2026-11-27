// Asosiy shaffof assistent oynasi.
import { useCallback, useRef } from 'react'
import { orchestrator } from '../services/assistant/Orchestrator'
import { useAssistant } from '../state/assistantStore'
import { useMousePassthrough } from '../hooks/useMousePassthrough'
import { ChatBubble } from './hud/ChatBubble'
import { ConfirmDialog } from './hud/ConfirmDialog'
import { ControlBar } from './hud/ControlBar'
import { Hud } from './hud/Hud'
import { AvatarCanvas, type AvatarCanvasHandle } from './scene3d/AvatarCanvas'

export function AssistantView() {
  const avatarRef = useRef<AvatarCanvasHandle>(null)

  // Modelga klik: gapirayotgan bo'lsa — to'xtatadi, aks holda uyg'otadi
  const onModelClick = useCallback(() => {
    const s = useAssistant.getState()
    if (s.state === 'speaking') orchestrator.interrupt()
    else if (!s.awake) void orchestrator.wake(true)
  }, [])

  useMousePassthrough(avatarRef, onModelClick)

  return (
    <div className="assistant-root relative h-screen w-screen select-none overflow-hidden">
      <AvatarCanvas ref={avatarRef} />
      <Hud />
      <ChatBubble />
      <ConfirmDialog />
      <ControlBar />
    </div>
  )
}

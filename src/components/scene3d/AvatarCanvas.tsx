// React komponenti: SceneManager'ni yaratadi va global holatga ulaydi.
import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react'
import { useAssistant } from '../../state/assistantStore'
import { SceneManager } from './SceneManager'

export interface AvatarCanvasHandle {
  hitTest(x: number, y: number): boolean
  setPointer(nx: number, ny: number): void
}

export const AvatarCanvas = forwardRef<AvatarCanvasHandle>(function AvatarCanvas(_props, ref) {
  const containerRef = useRef<HTMLDivElement>(null)
  const sceneRef = useRef<SceneManager | null>(null)
  const avatarCfg = useAssistant((s) => s.settings?.avatar)
  const setError = useAssistant((s) => s.setError)

  useImperativeHandle(ref, () => ({
    hitTest: (x, y) => sceneRef.current?.hitTest(x, y) ?? false,
    setPointer: (nx, ny) => sceneRef.current?.setPointer(nx, ny),
  }))

  useEffect(() => {
    const scene = new SceneManager(containerRef.current!)
    sceneRef.current = scene
    // Zustand o'zgarishlarini React render'siz to'g'ridan-to'g'ri sahnaga uzatamiz
    const unsub = useAssistant.subscribe((s) => {
      scene.setState(s.state)
      scene.setEmotion(s.emotion)
      scene.setAudioLevel(s.audioLevel)
    })
    return () => {
      unsub()
      scene.dispose()
      sceneRef.current = null
    }
  }, [])

  const cfgKey = JSON.stringify(avatarCfg ?? null)
  useEffect(() => {
    if (!avatarCfg || !sceneRef.current) return
    sceneRef.current.setAvatar(avatarCfg).catch((e: Error) => setError(`Avatar yuklanmadi: ${e.message}`))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cfgKey])

  return <div ref={containerRef} className="absolute inset-0" />
})

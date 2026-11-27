// Shaffof joylarda klik orqadagi oynalarga o'tadi; 3D model yoki
// [data-interactive] UI ustida esa oyna sichqonchani "ushlaydi".
// Model ustida: sudrash = oynani ko'chirish, g'ildirak = o'lcham, klik = uyg'otish.
import { useEffect, useRef, type RefObject } from 'react'
import { platform } from '../services/platform'
import type { CursorEvent } from '../types/bridge'
import type { AvatarCanvasHandle } from '../components/scene3d/AvatarCanvas'

export function useMousePassthrough(avatarRef: RefObject<AvatarCanvasHandle | null>, onModelClick: () => void) {
  const ignoring = useRef(true)
  const drag = useRef<{ x: number; y: number; moved: boolean } | null>(null)

  useEffect(() => {
    const setIgnore = (ignore: boolean) => {
      if (ignoring.current === ignore) return
      ignoring.current = ignore
      platform.setIgnoreMouse(ignore)
    }

    const overUi = (e: MouseEvent) => !!(e.target as HTMLElement | null)?.closest?.('[data-interactive]')
    const overModel = (e: MouseEvent) => avatarRef.current?.hitTest(e.clientX, e.clientY) ?? false

    const onMove = (e: MouseEvent) => {
      if (drag.current) {
        if (Math.hypot(e.screenX - drag.current.x, e.screenY - drag.current.y) > 4) drag.current.moved = true
        return
      }
      setIgnore(!(overUi(e) || overModel(e)))
      // Web rejimida (main process kursor yubormaydi) nigohni shu yerdan boshqaramiz
      const w = window.innerWidth
      const h = window.innerHeight
      avatarRef.current?.setPointer((e.clientX - w / 2) / (w / 2), (e.clientY - h * 0.35) / (h / 2))
    }

    const onDown = (e: MouseEvent) => {
      if (e.button !== 0 || overUi(e) || !overModel(e)) return
      drag.current = { x: e.screenX, y: e.screenY, moved: false }
      platform.startDrag()
    }

    const onUp = () => {
      if (!drag.current) return
      platform.stopDrag()
      const wasClick = !drag.current.moved
      drag.current = null
      if (wasClick) onModelClick()
    }

    const onWheel = (e: WheelEvent) => {
      if (!overModel(e)) return
      e.preventDefault()
      platform.resizeBy(e.deltaY < 0 ? 30 : -30)
    }

    const onLeave = () => {
      if (!drag.current) setIgnore(true)
    }

    const offCursor = platform.on('cursor', (c) => {
      const { nx, ny } = c as CursorEvent
      avatarRef.current?.setPointer(nx, ny)
    })

    window.addEventListener('mousemove', onMove)
    window.addEventListener('mousedown', onDown)
    window.addEventListener('mouseup', onUp)
    window.addEventListener('wheel', onWheel, { passive: false })
    document.addEventListener('mouseleave', onLeave)
    return () => {
      offCursor()
      window.removeEventListener('mousemove', onMove)
      window.removeEventListener('mousedown', onDown)
      window.removeEventListener('mouseup', onUp)
      window.removeEventListener('wheel', onWheel)
      document.removeEventListener('mouseleave', onLeave)
    }
  }, [avatarRef, onModelClick])
}

// Barcha avatar turlari uchun umumiy shartnoma.
// Yangi avatar turi qo'shish uchun shu interfeysni amalga oshiring.
import type * as THREE from 'three'
import type { AssistantState } from '../../../state/assistantStore'
import type { ExpressionParams } from '../expressions'

export interface AvatarFrame {
  time: number
  dt: number
  state: AssistantState
  expr: ExpressionParams
  /** 0..1 — og'iz ochiqligi (audio amplitudadan) */
  mouthOpen: number
  /** 0..1 — ko'z yumilishi (blink) */
  blink: number
  /** Kursor yo'nalishi: yaw (chap/o'ng), pitch (yuqori/past), radian */
  look: { yaw: number; pitch: number }
  /** Ovoz energiyasi 0..1 */
  audioLevel: number
}

export interface AvatarRig {
  /** Sahnaga qo'shiladigan ildiz obyekt */
  root: THREE.Object3D
  /** Kamera shu nuqtaga (yuz/bosh markazi) qaraydi */
  focus: THREE.Vector3
  /** Kadrga sig'ishi kerak bo'lgan balandlik */
  frameHeight: number
  /** Accent (neon) rangini o'zgartirish */
  setAccent(color: string): void
  update(frame: AvatarFrame): void
  dispose(): void
}

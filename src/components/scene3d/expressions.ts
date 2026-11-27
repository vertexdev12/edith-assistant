// Emotsiya va holatlar uchun yuz ifodasi parametrlari.
// Har qanday avatar (procedural / GLB / VRM) shu umumiy parametrlarni o'z
// morph target'lari yoki geometriyasiga o'giradi.
import type { Emotion } from '../../config/defaults'
import type { AssistantState } from '../../state/assistantStore'

export interface ExpressionParams {
  /** -1 (qayg'u) .. 1 (keng tabassum) */
  smile: number
  /** 0..1.3 — ko'z ochiqligi */
  eyeOpen: number
  /** -1..1 — qosh balandligi */
  browRaise: number
  /** -1..1 — qoshlarning qiyaligi (jiddiylik) */
  browTilt: number
  /** Bosh qiyaligi (radian, Z o'qi) */
  headTilt: number
  /** Bosh egilishi (radian, X o'qi, +pastga) */
  headPitch: number
  /** Neon/yorug'lik intensivligi 0..2 */
  glow: number
  /** Harakat energiyasi 0..1 */
  energy: number
  /** Asosiy rangdan og'ish: 0 = accent, 1 = issiq (amber) */
  warmth: number
}

export const NEUTRAL: ExpressionParams = {
  smile: 0.35, eyeOpen: 1, browRaise: 0, browTilt: 0, headTilt: 0, headPitch: 0, glow: 1, energy: 0.3, warmth: 0,
}

export const EMOTION_PRESETS: Record<Emotion, Partial<ExpressionParams>> = {
  neutral: {},
  playful: { smile: 1, eyeOpen: 0.85, browRaise: 0.4, headTilt: 0.14, glow: 1.25, energy: 0.8 },
  confident: { smile: 0.65, eyeOpen: 0.95, browRaise: 0.1, browTilt: 0.15, headPitch: -0.06, glow: 1.3, energy: 0.55 },
  thinking: { smile: 0.05, eyeOpen: 0.8, browRaise: 0.25, browTilt: -0.3, headTilt: -0.12, headPitch: -0.08, glow: 0.85, energy: 0.2 },
  serious: { smile: -0.15, eyeOpen: 0.9, browRaise: -0.35, browTilt: 0.45, headPitch: 0.05, glow: 1.1, energy: 0.35, warmth: 0.25 },
  surprised: { smile: 0.2, eyeOpen: 1.3, browRaise: 1, headPitch: -0.1, glow: 1.6, energy: 0.9 },
  explaining: { smile: 0.45, eyeOpen: 1.05, browRaise: 0.3, headTilt: 0.06, glow: 1.15, energy: 0.6 },
}

/** Holat (state machine) qo'shimcha ta'siri */
export const STATE_OVERLAY: Record<AssistantState, Partial<ExpressionParams>> = {
  idle: { glow: 0.8 },
  listening: { eyeOpen: 1.1, browRaise: 0.25, headPitch: 0.04, glow: 1.25 },
  thinking: {},
  speaking: {},
  acting: { warmth: 0.85, glow: 1.4, energy: 0.7 },
}

export function targetExpression(emotion: Emotion, state: AssistantState): ExpressionParams {
  const e = EMOTION_PRESETS[emotion]
  const s = STATE_OVERLAY[state]
  const out = { ...NEUTRAL, ...e } as ExpressionParams
  for (const [k, v] of Object.entries(s) as [keyof ExpressionParams, number][]) {
    // glow va energiya — maksimumini olamiz, qolganlarini qo'shamiz
    if (k === 'glow' || k === 'energy' || k === 'warmth' || k === 'eyeOpen') out[k] = Math.max(out[k], v)
    else out[k] = out[k] + v
  }
  return out
}

export function lerpExpression(cur: ExpressionParams, target: ExpressionParams, k: number) {
  for (const key of Object.keys(cur) as (keyof ExpressionParams)[]) {
    cur[key] += (target[key] - cur[key]) * k
  }
}

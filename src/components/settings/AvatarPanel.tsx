// Avatar sozlamalari: procedural byust yoki o'z .glb/.vrm faylingiz.
import { useState } from 'react'
import { platform } from '../../services/platform'
import type { AvatarConfig, Settings } from '../../types/bridge'
import { avatarTypeFromPath } from '../scene3d/avatars/loadAvatar'
import { Field, Section } from './ui'

export function AvatarPanel({ s, save }: { s: Settings; save: (p: Partial<Settings>) => Promise<void> }) {
  const a = s.avatar
  const [morph, setMorph] = useState(JSON.stringify(a.morphMap ?? {}, null, 2))
  const [url, setUrl] = useState('')
  const set = (patch: Partial<AvatarConfig>) => save({ avatar: { ...a, ...patch } })

  const pick = async () => {
    const path = await platform.pickModelFile()
    if (path) await set({ path, type: avatarTypeFromPath(path) })
  }

  return (
    <>
      <Section title="3D model" hint="Kodni o‘zgartirmasdan modelni almashtiring. .vrm — VRoid/VRM avatarlar, .glb — har qanday glTF model (morph target’lar avtomatik topiladi).">
        <div className="flex flex-wrap gap-2">
          <button className={`btn ${a.type === 'procedural' ? 'btn-primary' : ''}`} onClick={() => void set({ type: 'procedural', path: undefined })}>
            Standart android byust
          </button>
          <button className="btn" onClick={() => void pick()}>
            .glb / .vrm fayl tanlash…
          </button>
        </div>
        <Field label="Yoki URL (masalan /models/avatar.vrm — public/ papkadan)">
          <div className="flex gap-2">
            <input className="input flex-1" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="/models/my-avatar.glb" />
            <button className="btn" onClick={() => url && void set({ path: url, type: avatarTypeFromPath(url) })}>
              Yuklash
            </button>
          </div>
        </Field>
        <p className="text-xs text-slate-400">
          Joriy: <span className="font-mono text-cyan-200">{a.type}</span>
          {a.path && <span className="ml-2 break-all font-mono text-slate-500">{a.path.split('#').pop()}</span>}
        </p>
      </Section>

      <Section title="Ko‘rinish">
        <Field label={`O‘lcham: ${a.scale.toFixed(2)}`}>
          <input type="range" min={0.3} max={3} step={0.05} value={a.scale} onChange={(e) => void set({ scale: Number(e.target.value) })} />
        </Field>
        <Field label={`Vertikal siljish: ${a.offsetY.toFixed(2)}`}>
          <input type="range" min={-3} max={3} step={0.05} value={a.offsetY} onChange={(e) => void set({ offsetY: Number(e.target.value) })} />
        </Field>
        <Field label={`Burilish: ${Math.round((a.rotationY * 180) / Math.PI)}°`}>
          <input type="range" min={-Math.PI} max={Math.PI} step={0.05} value={a.rotationY} onChange={(e) => void set({ rotationY: Number(e.target.value) })} />
        </Field>
        <Field label="Neon (accent) rang">
          <input type="color" value={a.accentColor} onChange={(e) => void set({ accentColor: e.target.value })} />
        </Field>
      </Section>

      <Section
        title="Morph target xaritasi (GLB uchun, ixtiyoriy)"
        hint='Avtomatik topilmasa qo‘lda bog‘lang. Kalitlar: mouthOpen, smile, frown, blink, blinkRight, browUp, browDown. Masalan: {"mouthOpen":"jawOpen"}'
      >
        <textarea className="input h-28 font-mono text-xs" value={morph} onChange={(e) => setMorph(e.target.value)} />
        <button
          className="btn btn-primary"
          onClick={() => {
            try {
              void set({ morphMap: JSON.parse(morph || '{}') })
            } catch {
              alert('JSON noto‘g‘ri')
            }
          }}
        >
          Qo‘llash
        </button>
      </Section>
    </>
  )
}

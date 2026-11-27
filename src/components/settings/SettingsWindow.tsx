// Sozlamalar oynasi: API kalit, ovoz, avatar, xotira, eslatmalar, ruxsatlar.
import { useEffect, useState } from 'react'
import { platform, isDesktop } from '../../services/platform'
import type { Settings } from '../../types/bridge'
import { AvatarPanel } from './AvatarPanel'
import { MemoryPanel } from './MemoryPanel'
import { NotesPanel } from './NotesPanel'
import { Field, Section } from './ui'

const TABS = ['Umumiy', 'Ovoz', 'Avatar', 'Xotira', 'Eslatmalar', 'Ruxsatlar'] as const
type Tab = (typeof TABS)[number]

export function SettingsWindow() {
  const [tab, setTab] = useState<Tab>('Umumiy')
  const [s, setS] = useState<Settings | null>(null)
  const [saved, setSaved] = useState(false)

  useEffect(() => {
    void platform.getSettings().then(setS)
    return platform.on('settings-changed', (next) => setS(next as Settings))
  }, [])

  if (!s) return <div className="p-6 text-cyan-100">Yuklanmoqda…</div>

  const save = async (patch: Partial<Settings>) => {
    setS(await platform.saveSettings(patch))
    setSaved(true)
    setTimeout(() => setSaved(false), 1200)
  }

  return (
    <div className="settings-root min-h-screen bg-[#0b0f14] text-slate-200">
      <header className="flex items-center gap-3 border-b border-cyan-500/20 px-6 py-4">
        <div className="h-3 w-3 rounded-full bg-cyan-300 shadow-[0_0_12px_#3fd4ff]" />
        <h1 className="text-lg font-semibold tracking-wide text-cyan-100">E.D.I.T.H. — Sozlamalar</h1>
        {saved && <span className="text-xs text-emerald-300">Saqlandi ✓</span>}
      </header>
      <nav className="flex flex-wrap gap-1 border-b border-cyan-500/10 px-4 py-2">
        {TABS.map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`rounded-md px-3 py-1.5 text-sm ${tab === t ? 'bg-cyan-500/15 text-cyan-100' : 'text-slate-400 hover:text-slate-200'}`}
          >
            {t}
          </button>
        ))}
      </nav>
      <main className="mx-auto max-w-2xl space-y-6 p-6">
        {tab === 'Umumiy' && <GeneralTab s={s} save={save} />}
        {tab === 'Ovoz' && <VoiceTab s={s} save={save} />}
        {tab === 'Avatar' && <AvatarPanel s={s} save={save} />}
        {tab === 'Xotira' && <MemoryPanel />}
        {tab === 'Eslatmalar' && <NotesPanel />}
        {tab === 'Ruxsatlar' && <PermissionsTab s={s} save={save} />}
      </main>
    </div>
  )
}

type TabProps = { s: Settings; save: (p: Partial<Settings>) => Promise<void> }

function GeneralTab({ s, save }: TabProps) {
  const [key, setKey] = useState('')
  return (
    <>
      <Section title="Gemini API">
        <Field label="API kalit" hint={s.geminiApiKey ? `Joriy: ${s.geminiApiKey}` : '.env dagi GEMINI_API_KEY ishlatiladi (agar bo‘lsa)'}>
          <div className="flex gap-2">
            <input className="input flex-1" type="password" placeholder="AIza…" value={key} onChange={(e) => setKey(e.target.value)} />
            <button className="btn btn-primary" onClick={() => key && void save({ geminiApiKey: key.trim() }).then(() => setKey(''))}>
              Saqlash
            </button>
            {s.geminiApiKey && (
              <button className="btn" onClick={() => void save({ geminiApiKey: '' })}>
                O‘chirish
              </button>
            )}
          </div>
          {!isDesktop && (
            <p className="mt-1 text-xs text-amber-300/80">
              Web rejim: kalit faqat shu brauzerning localStorage’ida saqlanadi va to‘g‘ridan-to‘g‘ri Google’ga yuboriladi.
            </p>
          )}
        </Field>
        <Field label="Model" hint="Har bir modelning bepul kunlik limiti alohida. Limit tugasa, boshqa flash / flash-lite modelga o‘ting (AI Studio’dagi ro‘yxatdan).">
          <input className="input" value={s.model} onChange={(e) => void save({ model: e.target.value })} />
        </Field>
      </Section>
      <Section title="Shaxsiy">
        <Field label="Ismingiz (ixtiyoriy)">
          <input className="input" value={s.userName} onChange={(e) => void save({ userName: e.target.value })} />
        </Field>
        <Field label="Chat pufakchasini ko‘rsatish">
          <input type="checkbox" checked={s.showChatBubble} onChange={(e) => void save({ showChatBubble: e.target.checked })} />
        </Field>
      </Section>
    </>
  )
}

function VoiceTab({ s, save }: TabProps) {
  return (
    <>
      <Section title="Chaqiruv va tinglash">
        <Field label="Doimiy tinglash (“Hey FRIDAY”)">
          <input type="checkbox" checked={s.alwaysListening} onChange={(e) => void save({ alwaysListening: e.target.checked })} />
        </Field>
        <Field label="Chaqiruv so‘zlari" hint="Vergul bilan ajrating">
          <input
            className="input"
            defaultValue={s.wakeWords.join(', ')}
            onBlur={(e) => void save({ wakeWords: e.target.value.split(',').map((w) => w.trim()).filter(Boolean) })}
          />
        </Field>
        <Field label={`Mikrofon sezgirligi: ${Math.round(s.micSensitivity * 100)}%`}>
          <input type="range" min={0} max={1} step={0.05} value={s.micSensitivity} onChange={(e) => void save({ micSensitivity: Number(e.target.value) })} />
        </Field>
        <Field label="Nutqni aniqlash (STT)">
          <select className="input" value={s.sttEngine} onChange={(e) => void save({ sttEngine: e.target.value as Settings['sttEngine'] })}>
            <option value="auto">Avtomatik</option>
            <option value="gemini-vad">Gemini (VAD + transkripsiya)</option>
            <option value="webspeech">Web Speech API (faqat Chrome/Edge brauzer)</option>
          </select>
        </Field>
        <Field label="Kuzatuv oynasi (follow-up), soniya">
          <input className="input" type="number" min={3} max={120} value={s.followUpWindowMs / 1000} onChange={(e) => void save({ followUpWindowMs: Number(e.target.value) * 1000 })} />
        </Field>
        <Field label="Til (BCP-47)">
          <input className="input" value={s.language} onChange={(e) => void save({ language: e.target.value })} />
        </Field>
      </Section>
      <Section title="Ovozli javob (TTS)">
        <Field label="TTS dvigateli">
          <select className="input" value={s.ttsEngine} onChange={(e) => void save({ ttsEngine: e.target.value as Settings['ttsEngine'] })}>
            <option value="gemini">Gemini TTS (tabiiy ovoz, real lab-sinxron)</option>
            <option value="browser">Tizim/brauzer TTS (tezkor, oflayn)</option>
            <option value="off">O‘chirilgan</option>
          </select>
        </Field>
        <Field label="Gemini ovozi" hint="Masalan: Kore, Puck, Aoede, Charon, Leda, Zephyr">
          <input className="input" value={s.ttsVoice} onChange={(e) => void save({ ttsVoice: e.target.value })} />
        </Field>
        <Field label="TTS modeli">
          <input className="input" value={s.ttsModel} onChange={(e) => void save({ ttsModel: e.target.value })} />
        </Field>
      </Section>
    </>
  )
}

function PermissionsTab({ s, save }: TabProps) {
  const [apps, setApps] = useState(JSON.stringify(s.allowedApps, null, 2))
  const [err, setErr] = useState('')
  return (
    <>
      <Section title="Ishonchli domenlar" hint="Bu domenlardagi https havolalar tasdiqsiz ochiladi. Boshqalari — tasdiq bilan.">
        <textarea
          className="input h-28 font-mono text-xs"
          defaultValue={s.trustedDomains.join('\n')}
          onBlur={(e) => void save({ trustedDomains: e.target.value.split(/\s+/).map((d) => d.trim().toLowerCase()).filter(Boolean) })}
        />
      </Section>
      <Section title="Ruxsat etilgan dasturlar" hint='Faqat shu ro‘yxatdagi dasturlar ochiladi (har doim tasdiq bilan). Format: [{"name":"vscode","command":"code","args":[]}]'>
        <textarea className="input h-48 font-mono text-xs" value={apps} onChange={(e) => setApps(e.target.value)} />
        {err && <p className="text-xs text-rose-300">{err}</p>}
        <button
          className="btn btn-primary mt-2"
          onClick={() => {
            try {
              const parsed = JSON.parse(apps)
              if (!Array.isArray(parsed) || !parsed.every((a) => typeof a.name === 'string' && typeof a.command === 'string')) throw new Error('Noto‘g‘ri format')
              setErr('')
              void save({ allowedApps: parsed })
            } catch (e) {
              setErr((e as Error).message)
            }
          }}
        >
          Saqlash
        </button>
      </Section>
    </>
  )
}

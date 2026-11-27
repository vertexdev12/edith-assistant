# E.D.I.T.H. — 3D desktop AI assistent

Shaxsiy AI assistent: aqlli, o‘ziga ishongan, biroz hazilkash, lekin vazifani tez va aniq bajaradi.
Electron + Vite + React + TypeScript + Tailwind CSS + Three.js asosida, Gemini API bilan ishlaydi.
Chaqiruv: **“Hey FRIDAY”**.

- Shaffof, chegarasiz, har doim boshqa oynalar ustida turadigan 3D oyna
- Bo‘sh shaffof joylardan klik orqadagi oynalarga o‘tadi; model ustida esa sudrash, o‘lcham o‘zgartirish ishlaydi
- Kursorni bosh va nigoh bilan kuzatadi (butun ekran bo‘ylab)
- Holatlar: `idle` · `listening` · `thinking` · `speaking` · `acting`
- Gemini javobidagi yashirin `[[emotion:…]]` teg orqali yuz ifodasi, bosh harakati va yorug‘lik o‘zgaradi
- Ovozga sinxron og‘iz harakati (Web Audio `AnalyserNode`)
- “Hey FRIDAY” chaqiruvi, ovozli kirish va chiqish, barge-in (gapirayotganda gapingizni boshlasangiz darhol to‘xtaydi)
- Doimiy xotira, eslatmalar, ekranni ko‘rib tahlil qilish, kengaytiriladigan tool registry
- Standart android byusti kod bilan yasalgan; o‘z `.glb` / `.vrm` modelingizni Sozlamalar orqali qo‘yasiz, kod o‘zgarmaydi

---

## Ishga tushirish

Talab: **Node.js 20+** (22 tavsiya etiladi).

```bash
npm install
```

```bash
cp .env.example .env
```

`.env` faylida `GEMINI_API_KEY=...` qatorini to‘ldiring. Kalitni https://aistudio.google.com/apikey sahifasidan olasiz.
Kalitni ilova ichidagi **Sozlamalar → Umumiy** bo‘limidan ham kiritish mumkin; u `.env`dagi kalitdan ustun turadi.

```bash
npm run dev
```

Boshqa buyruqlar:

| Buyruq | Vazifasi |
|---|---|
| `npm run dev` | Electron desktop ilova (HMR bilan) |
| `npm run dev:web` | Faqat brauzerdagi demo rejim (Electron’siz) |
| `npm run build` | O‘rnatiladigan paket: `release/` (dmg / nsis / AppImage) |
| `npm run build:app` | Faqat `dist/` va `dist-electron/` (paketlamasdan) |
| `npm run build:web` | Web demo build: `dist/` |
| `npm run typecheck` | TypeScript tekshiruvi |

### Foydalanish

- **“Hey FRIDAY”** deng: assistent uyg‘onadi va qisqa javob beradi. Keyin buyruqni ayting.
  Bir jumlada ham bo‘ladi: “Hey FRIDAY, soat necha bo‘ldi?”
- Javobdan keyin taxminan 12 soniya davomida chaqiruv so‘zisiz ham tinglaydi (bu muddat sozlanadi).
- **Ctrl/Cmd + Shift + Space**: global tezkor tugma, chaqiruv so‘zi bilan bir xil ishlaydi.
- Modelga **klik**: uyg‘otadi, gapirayotgan bo‘lsa to‘xtatadi. **Sudrash**: oynani ko‘chiradi. **G‘ildirak**: o‘lchamni o‘zgartiradi.
- Oyna ustiga kursorni olib borsangiz, pastda panel chiqadi: mikrofon, matnli buyruq, to‘xtatish, sozlamalar, yashirish.
- Tray ikonkasi orqali oynani yashirish yoki ko‘rsatish, sozlamalar va xotirani ochish, ilovadan chiqish mumkin.

---

## Arxitektura

```
edith-assistant/
├── electron/                     # Main process (Node.js)
│   ├── main.ts                   # Kirish nuqtasi: oynalar, tray, global hotkey, kursor kuzatuvi
│   ├── windows.ts                # Shaffof always-on-top oyna + sozlamalar oynasi
│   ├── tray.ts                   # System Tray menyusi
│   ├── ipc.ts                    # IPC handler'lar (settings, memory, screen, open, drag/resize)
│   ├── preload.ts                # contextBridge → window.edith (xavfsiz, cheklangan API)
│   ├── store.ts                  # userData ichidagi JSON fayllar: settings / memory / notes
│   ├── screen.ts                 # desktopCapturer bilan ekran rasmi
│   ├── launcher.ts               # URL / dastur ochish (protokol va allowlist tekshiruvi)
│   └── env.ts                    # .env o'quvchi
├── src/
│   ├── App.tsx                   # Route: asosiy oyna yoki #/settings
│   ├── types/bridge.ts           # Main ↔ renderer umumiy tiplar
│   ├── config/defaults.ts        # Standart sozlamalar, emotsiyalar, kontekst limitlari
│   ├── state/assistantStore.ts   # Zustand: state machine, emotsiya, HUD, tasdiq
│   ├── services/
│   │   ├── platform.ts           # Electron bridge yoki web fallback (localStorage, getDisplayMedia)
│   │   ├── assistant/Orchestrator.ts  # Wake word → Gemini → tool'lar → TTS → barge-in
│   │   ├── gemini/
│   │   │   ├── client.ts         # GoogleGenAI klienti (kalit kodda yo'q)
│   │   │   ├── systemPrompt.ts   # E.D.I.T.H. xarakteri + javob formati + xotira
│   │   │   ├── chat.ts           # Function calling sikli, qisqa kontekst
│   │   │   ├── emotion.ts        # [[emotion:...]] tegini ajratish
│   │   │   ├── speech.ts         # Gemini STT (transkripsiya) va TTS
│   │   │   └── vision.ts         # Ekran rasmi tahlili
│   │   ├── audio/
│   │   │   ├── AudioOutput.ts    # Ijro + AnalyserNode amplitudasi, darhol stop()
│   │   │   ├── MicVad.ts         # Mikrofon + VAD (nutq segmentlari → WAV)
│   │   │   ├── WebSpeechInput.ts # Brauzer Web Speech API (Chrome/Edge)
│   │   │   ├── wakeWord.ts       # "Hey FRIDAY" aniqlash
│   │   │   └── wav.ts            # PCM/WAV yordamchilari
│   │   └── memory/
│   │       ├── MemoryService.ts  # Doimiy xotira + relevantlik bo'yicha tanlash
│   │       ├── relevance.ts      # Lokal kalit so'z skoringi
│   │       └── NotesService.ts   # Eslatma / vazifa + vaqtli eslatmalar
│   ├── tools/
│   │   ├── types.ts              # Tool interfeysi
│   │   ├── registry.ts           # Markaziy ro'yxat → Gemini declarations + runTool()
│   │   ├── captureScreen.ts      # capture_screen_and_analyze
│   │   ├── systemInfo.ts         # get_system_info
│   │   ├── openUrlOrApp.ts       # open_url_or_app
│   │   ├── notes.ts              # manage_notes_or_reminders
│   │   └── memory.ts             # manage_memory
│   ├── components/
│   │   ├── AssistantView.tsx     # Asosiy shaffof oyna
│   │   ├── scene3d/
│   │   │   ├── SceneManager.ts   # Renderer, kamera, yorug'lik, sikl, blink, lab-sinxron, raycast
│   │   │   ├── AvatarCanvas.tsx  # React ↔ SceneManager
│   │   │   ├── expressions.ts    # Emotsiya/holat → yuz parametrlari
│   │   │   └── avatars/
│   │   │       ├── types.ts      # AvatarRig interfeysi
│   │   │       ├── ProceduralBust.ts  # Standart android byust (kod bilan yasalgan)
│   │   │       ├── GltfAvatar.ts # .glb: morph target'lar, head bone, animatsiyalar
│   │   │       ├── VrmAvatar.ts  # .vrm: expressionManager, lookAt
│   │   │       └── loadAvatar.ts # Fabrika
│   │   ├── hud/                  # Hud, ChatBubble, ConfirmDialog, ControlBar
│   │   └── settings/             # Sozlamalar oynasi, Avatar, Xotira, Eslatmalar
│   └── hooks/useMousePassthrough.ts
├── vite.config.mts               # dev / web rejimlari, CSP
├── electron-builder.yml
├── vercel.json · netlify.toml · railway.json
└── DEPLOYMENT.md
```

### Ma’lumot oqimi

```
Mikrofon ─► MicVad (VAD) ─► Gemini STT ─► wakeWord ─┐
   │  (onSpeechStart ─► barge-in: audio.stop())      │
Matn kiritish ───────────────────────────────────────┤
                                                     ▼
            Orchestrator ─► chat.ts ─► Gemini (system prompt + dolzarb xotira + so'nggi 8 tur)
                 │              │  ▲
                 │              ▼  │ functionResponse
                 │         tools/registry ─► tool.execute() ─► platform (IPC) ─► Electron main
                 ▼
     [[emotion:x]] + matn ─► store (emotion, state) ─► SceneManager (yuz, bosh, yorug'lik)
                 └─► Gemini TTS ─► AudioOutput (AnalyserNode) ─► audioLevel ─► og'iz harakati
```

### Holatlar (state machine)

| Holat | Qachon | 3D reaksiya |
|---|---|---|
| `idle` | Uxlab turibdi, faqat “Hey FRIDAY”ni kutadi | Xira neon, nafas olish, blink, kursorga qarash |
| `listening` | Uyg‘ongan yoki follow-up oynasi | Yorqinroq, pulsatsiya, qoshlar ko‘tarilgan |
| `thinking` | Gemini javobini kutyapti | Yuqoriga va chetga “o‘ylab” qaraydi, bosh qiyshaygan |
| `acting` | Tool ishlayapti (HUD’da ko‘rinadi) | Neon amber rangga o‘tadi, nigoh skan qiladi |
| `speaking` | Ovoz chiqyapti | Og‘iz va yorug‘lik ovoz amplitudasiga sinxron |

### Emotsiyalar

Gemini har javob boshida `[[emotion:NOM]]` yozadi. Teg UI’da ko‘rinmaydi va `expressions.ts` orqali avatarga uzatiladi.
Mavjud qiymatlar: `neutral`, `playful`, `confident`, `thinking`, `serious`, `surprised`, `explaining`.
Yangi emotsiya qo‘shish uchun `config/defaults.ts` dagi `EMOTIONS` ro‘yxatiga va `expressions.ts` dagi `EMOTION_PRESETS` ga yozuv qo‘shasiz.

### Xotira

- Desktop rejimda `userData/memory.json` faylida saqlanadi. Joylashuvi: Windows’da `%APPDATA%/edith-assistant`, macOS’da `~/Library/Application Support/edith-assistant`, Linux’da `~/.config/edith-assistant`. Web rejimda `localStorage` ishlatiladi.
- Har so‘rovda Gemini’ga butun tarix yuborilmaydi. Faqat so‘rovga mos, muhim va yaqinda ishlatilgan **8 ta xotira** hamda **so‘nggi 8 ta suhbat turi** yuboriladi.
- “Buni eslab qol: …”, “Men haqimda nimalarni bilasan?”, “Buni unut” kabi iboralar `manage_memory` tool’ini chaqiradi.
- Barcha yozuvlarni **Sozlamalar → Xotira** bo‘limida ko‘rish, qidirish, qo‘shish va o‘chirish mumkin.

### O‘z 3D modelingizni qo‘yish

**Sozlamalar → Avatar → “.glb / .vrm fayl tanlash…”**.
- **VRM**: ifodalar (`aa`, `happy`, `blink`, `surprised` …) va `lookAt` avtomatik ishlaydi.
- **GLB**: `jawOpen`, `mouthSmile`, `eyeBlinkLeft` kabi (ARKit / ReadyPlayerMe) morph target’lar avtomatik topiladi. Nomlari boshqacha bo‘lsa, “Morph target xaritasi” maydoniga JSON yozing. Bosh suyagi (`Head`) bo‘lsa, nigohni o‘sha boshqaradi. Modelda `idle` animatsiyasi bo‘lsa, o‘zi ijro etiladi.
- O‘lcham, siljish, burilish va neon rangini o‘sha sahifadagi slayderlar bilan sozlaysiz.
- Yangi avatar **turi** kerak bo‘lsa (masalan Live2D), `avatars/types.ts` dagi `AvatarRig` interfeysini amalga oshirib, `loadAvatar.ts` ga qo‘shasiz.

### Xavfsizlik

- API kalit kodda yozilmagan. U `.env` yoki sozlamalardan olinadi, sozlamalar UI’da maskalangan holda (`••••abcd`) ko‘rsatiladi.
- Renderer’da `contextIsolation: true`, `sandbox: true`, `nodeIntegration: false` yoqilgan. Tizimga faqat `preload.ts` dagi cheklangan API orqali murojaat qilinadi.
- `open_url_or_app`: faqat `http`, `https` va `mailto` protokollariga ruxsat bor. Ishonchli domenlar tasdiqsiz ochiladi, qolgan saytlar tasdiq bilan. Dasturlar **faqat** allowlist’dan, har doim tasdiq bilan va `shell: false` holatida ishga tushadi.
- Model fayllarini o‘qish faqat foydalanuvchi o‘zi tanlagan `.glb`/`.vrm` fayllar uchun ruxsat etilgan.
- Production build’ga qat’iy Content-Security-Policy qo‘shiladi.
- **Diqqat:** renderer Gemini’ga to‘g‘ridan-to‘g‘ri murojaat qilgani uchun kalit renderer xotirasiga yuklanadi. Shaxsiy desktop ilova uchun bu me’yorida, lekin kalitni boshqalar bilan bo‘lishilgan kompyuterda saqlamang.

### Ma’lum cheklovlar

- Electron’da Chromium’ning Web Speech API’si ishlamaydi, shuning uchun desktop’da nutq **VAD + Gemini transkripsiya** orqali aniqlanadi. Passiv rejimda ham har bir gap transkripsiyaga yuboriladi, bu esa API so‘rovlari sonini oshiradi. Xarajatni kamaytirish uchun “Doimiy tinglash”ni o‘chirib, **Ctrl+Shift+Space** tugmasidan foydalaning.
- Barge-in mikrofon aks-sadosiga bog‘liq. Dinamik baland bo‘lsa, assistent o‘z ovozini sizning gapingiz deb qabul qilishi mumkin. Quloqchin ishlating yoki **Ovoz → Mikrofon sezgirligi**ni pasaytiring.
- Linux’da shaffof oyna kompozitor (masalan GNOME/KDE) talab qiladi.

---

## Qanday qilib yangi tool qo‘shish mumkin?

Uch qadam kifoya. Gemini function declaration’lari, HUD, tasdiq oynasi va xatolarni ushlash avtomatik ishlaydi.

**1. `src/tools/` papkasida yangi fayl yarating**, masalan `src/tools/weather.ts`:

```ts
import { defineTool } from './types'

type Args = { city: string }

export const weatherTool = defineTool<Args>({
  name: 'get_weather',                       // Gemini shu nom bilan chaqiradi
  description: 'Berilgan shahar uchun joriy ob-havoni qaytaradi.',
  parametersSchema: {                        // Oddiy JSON Schema
    type: 'object',
    properties: {
      city: { type: 'string', description: 'Shahar nomi, masalan Toshkent' },
    },
    required: ['city'],
  },
  requiresConfirmation: false,               // yoki (args, ctx) => boolean
  hudLabel: (a) => `Ob-havo: ${a.city}`,      // HUD'da ko'rinadigan matn
  async execute(args, ctx) {
    const res = await fetch(
      `https://wttr.in/${encodeURIComponent(args.city)}?format=j1`,
    )
    if (!res.ok) return { ok: false, error: `HTTP ${res.status}` }
    const data = await res.json()
    const c = data.current_condition?.[0]
    return {
      ok: true,
      data: { tempC: c?.temp_C, desc: c?.weatherDesc?.[0]?.value },
      summary: `${args.city}: ${c?.temp_C}°C`,
    }
  },
})
```

**2. `src/tools/registry.ts` faylida ro‘yxatdan o‘tkazing:**

```ts
import { weatherTool } from './weather'

export const TOOLS = [
  captureScreenTool,
  systemInfoTool,
  openUrlOrAppTool,
  notesTool,
  memoryTool,
  weatherTool,   // ← shu qator
]
```

**3. Agar tool tashqi domenga murojaat qilsa**, `vite.config.mts` dagi `CSP` ichidagi `connect-src` ga o‘sha domenni qo‘shing (misolda `https://wttr.in`).

Boshqa joyda hech narsa o‘zgarmaydi.

Foydali maslahatlar:
- `ctx` ichida `platform` (IPC orqali tizim imkoniyatlari), `memory`, `notes`, `settings`, `analyzeImage()` va `userRequest` bor.
- Tool’ga Node.js / OS darajasidagi imkoniyat kerak bo‘lsa (fayl tizimi, shell), uni **main process**da yozing: `electron/ipc.ts` ga `ipcMain.handle('my:action', …)`, `electron/preload.ts` va `src/types/bridge.ts` ga metod qo‘shasiz, so‘ng tool’dan `ctx.platform.myAction()` ni chaqirasiz. Bunday tool’larda kiruvchi argumentlarni main process’da ham albatta tekshiring.
- Xavfli amallar uchun `requiresConfirmation: true` qo‘ying. Shunda foydalanuvchi HUD’da “Ha, bajar” tugmasini bosmaguncha tool ishga tushmaydi.

---

## Deploy

Vercel, Netlify va Railway’ga joylash bo‘yicha qo‘llanma: [DEPLOYMENT.md](./DEPLOYMENT.md).

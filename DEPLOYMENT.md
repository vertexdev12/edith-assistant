# Deploy qo‘llanmasi

## Avval muhim bir narsa

E.D.I.T.H. asosan **desktop ilova** (Electron). Shaffof “always on top” oyna, tray, `desktopCapturer`, dastur ochish va global hotkey **faqat desktop’da** ishlaydi. Vercel, Netlify va Railway esa web hostinglar, ular Electron ilovani “ishga tushira” olmaydi.

Shuning uchun ikki xil tarqatish yo‘li bor:

| Maqsad | Qayerga | Qanday |
|---|---|---|
| Haqiqiy desktop assistent | GitHub Releases yoki o‘z saytingiz | `npm run build` buyrug‘i `.exe`, `.dmg` yoki `.AppImage` yaratadi |
| Brauzerdagi demo / landing | Vercel · Netlify · Railway | `npm run build:web`, natija `dist/` papkada |

Web demo rejimida 3D avatar, emotsiyalar, Gemini chat, tool’lar, xotira (`localStorage`), Gemini TTS, ovozli kirish (Chrome/Edge’da Web Speech API, boshqa brauzerlarda Gemini STT) ishlaydi. Ekranni ko‘rish uchun brauzer har safar `getDisplayMedia` orqali ruxsat so‘raydi. Dastur ochish, tray va shaffof oyna web rejimda ishlamaydi.

### ⚠️ API kalit xavfsizligi (web uchun)

- Ochiq deploy’da `VITE_GEMINI_API_KEY` o‘zgaruvchisini **o‘rnatmang**. `VITE_` bilan boshlanadigan har qanday qiymat JS bundle ichiga ochiq matn sifatida yoziladi va saytga kirgan har kim uni ko‘ra oladi.
- To‘g‘ri yo‘l shu: har bir foydalanuvchi o‘z kalitini **Sozlamalar → Umumiy** bo‘limida kiritadi. Kalit faqat o‘sha brauzerning `localStorage`’ida saqlanadi va to‘g‘ridan-to‘g‘ri `generativelanguage.googleapis.com` ga yuboriladi.
- Agar yagona umumiy kalit bilan ishlatmoqchi bo‘lsangiz, Gemini so‘rovlarini server tomonidagi proxy (masalan Vercel Function) orqali o‘tkazing va unga autentifikatsiya hamda rate-limit qo‘ying. Bu loyiha hozircha bunday proxy’ni o‘z ichiga olmaydi.

### Electron binarini o‘tkazib yuborish

`electron` paketi `npm install` paytida taxminan 100 MB binar yuklab oladi. Web build uchun u kerak emas, shuning uchun barcha konfiguratsiyalarda `ELECTRON_SKIP_BINARY_DOWNLOAD=1` o‘rnatilgan.

---

## 1. Vercel

Repoda tayyor `vercel.json` bor:

```json
{
  "installCommand": "ELECTRON_SKIP_BINARY_DOWNLOAD=1 npm ci",
  "buildCommand": "npm run build:web",
  "outputDirectory": "dist",
  "framework": null
}
```

**Dashboard orqali:**
1. Loyihani GitHub’ga push qiling.
2. https://vercel.com/new sahifasida repo’ni tanlang.
3. Sozlamalar `vercel.json` dan avtomatik olinadi. **Deploy** tugmasini bosing.

**CLI orqali:**

```bash
npm i -g vercel
```

```bash
vercel
```

```bash
vercel --prod
```

---

## 2. Netlify

Repoda tayyor `netlify.toml` bor (build buyrug‘i `npm run build:web`, publish papkasi `dist`, Node 22 va `ELECTRON_SKIP_BINARY_DOWNLOAD=1`).

**Dashboard orqali:**
1. https://app.netlify.com sahifasida **Add new site → Import an existing project** ni tanlang.
2. GitHub repo’ni ulang. Sozlamalar `netlify.toml` dan olinadi.
3. **Deploy** tugmasini bosing.

**CLI orqali:**

```bash
npm i -g netlify-cli
```

```bash
netlify deploy --build
```

```bash
netlify deploy --build --prod
```

**Drag & drop usuli:** lokal kompyuterda `npm run build:web` ni ishga tushiring va `dist/` papkani https://app.netlify.com/drop sahifasiga tashlang.

---

## 3. Railway

Railway statik saytni server sifatida ishga tushiradi. Repoda tayyor `railway.json` bor: build buyrug‘i `npm run build:web`, start buyrug‘i `npm run start:web` (`vite preview` Railway bergan `$PORT` portida ishlaydi).

1. https://railway.com/new sahifasida **Deploy from GitHub repo** ni tanlang.
2. **Variables** bo‘limiga quyidagini qo‘shing:
   - `ELECTRON_SKIP_BINARY_DOWNLOAD` = `1`
3. Deploy tugagach, **Settings → Networking → Generate Domain** orqali ochiq domen oling.

CLI orqali:

```bash
npm i -g @railway/cli
```

```bash
railway login
```

```bash
railway init
```

```bash
railway variables --set ELECTRON_SKIP_BINARY_DOWNLOAD=1
```

```bash
railway up
```

---

## 4. Desktop ilovani tarqatish (asosiy yo‘l)

```bash
npm run build
```

Natija `release/<versiya>/` papkasida chiqadi: Windows uchun `.exe` (NSIS), macOS uchun `.dmg`, Linux uchun `.AppImage`. Har bir OS uchun build’ni o‘sha OS’da qilish eng ishonchli yo‘l. GitHub Actions’da `macos-latest`, `windows-latest` va `ubuntu-latest` matritsasidan foydalanishingiz mumkin.

Tayyor fayllarni **GitHub Releases**’ga yuklang va landing sahifangizdan (Vercel yoki Netlify’dagi web demo) ularga havola qo‘ying.

Eslatmalar:
- Paketlangan ilovada `.env` ishlatish shart emas. Foydalanuvchi kalitni **Sozlamalar** orqali kiritadi va u userData papkasida saqlanadi.
- macOS’da mikrofon va ekranni yozib olish uchun tizim ruxsatlari so‘raladi (System Settings → Privacy & Security). Notarizatsiya uchun Apple Developer sertifikati kerak bo‘ladi.
- Windows’da imzolanmagan `.exe` SmartScreen ogohlantirishini chiqaradi. Code signing sertifikati bilan bu ogohlantirish yo‘qoladi.

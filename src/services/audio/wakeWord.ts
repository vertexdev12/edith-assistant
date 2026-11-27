// "Hey FRIDAY" chaqiruvini aniqlash va matndan ajratish.

const normalize = (s: string) =>
  s
    .toLowerCase()
    .replace(/[‘’ʻʼ`'.,!?;:"«»—-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()

/** Transkripsiyada tez-tez uchraydigan noto'g'ri yozilishlar */
const FUZZY = ['fraydey', 'fraydi', 'frayday', 'fridey', 'friday', 'фрайдей', 'фрайдэй', 'пятница']

export function detectWakeWord(text: string, wakeWords: string[]): { matched: boolean; rest: string } {
  const t = normalize(text)
  const variants = [...wakeWords.map(normalize), ...FUZZY.flatMap((f) => [`hey ${f}`, `hi ${f}`, `эй ${f}`, f])]
    .filter(Boolean)
    .sort((a, b) => b.length - a.length) // avval eng uzunini tekshiramiz

  for (const w of variants) {
    const idx = t.indexOf(w)
    // Chaqiruv gap boshida yoki dastlabki bir necha so'zda bo'lishi kerak
    if (idx >= 0 && idx <= 12) {
      const rest = t.slice(idx + w.length).trim()
      return { matched: true, rest }
    }
  }
  return { matched: false, rest: text }
}

const ACKS = [
  'Shu yerdaman.',
  'Eshitaman, boss.',
  'Ha, tayyorman.',
  'Xizmatingizdaman.',
  'Qulog‘im sizda.',
]

export const randomAck = () => ACKS[Math.floor(Math.random() * ACKS.length)]

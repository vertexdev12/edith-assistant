// Gemini javobidan yashirin emotsiya tegini ajratib olish.
import { EMOTIONS, type Emotion } from '../../config/defaults'

const TAG_RE = /\[\[\s*emotion\s*:\s*([a-z_]+)\s*\]\]/gi

export function extractEmotion(raw: string): { text: string; emotion: Emotion } {
  let emotion: Emotion = 'neutral'
  let found = false
  const text = raw
    .replace(TAG_RE, (_m, name: string) => {
      const n = name.toLowerCase() as Emotion
      if (!found && (EMOTIONS as readonly string[]).includes(n)) {
        emotion = n
        found = true
      }
      return ''
    })
    // Ovozli javob uchun markdown qoldiqlarini tozalaymiz
    .replace(/\*\*|__|`{1,3}|^#+\s*/gm, '')
    .trim()

  if (!found) emotion = guessEmotion(text)
  return { text, emotion }
}

/** Teg bo'lmasa — oddiy evristika */
function guessEmotion(text: string): Emotion {
  if (/[?]$/.test(text)) return 'thinking'
  if (/!|😄|😉|haha|ahah/i.test(text)) return 'playful'
  if (text.length > 280) return 'explaining'
  return 'neutral'
}

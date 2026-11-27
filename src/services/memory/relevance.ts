// Yengil, lokal relevantlik hisoblagichi (embedding'siz).
// Token mosligi + teglar + qisman (prefiks) moslik.
import type { MemoryItem } from '../../types/bridge'

const STOP = new Set([
  'va', 'bu', 'u', 'men', 'sen', 'biz', 'bilan', 'uchun', 'ham', 'edi', 'qanday', 'nima', 'menga',
  'the', 'a', 'an', 'is', 'are', 'to', 'of', 'and', 'in', 'on', 'my', 'me', 'i', 'you', 'it', 'what',
  'и', 'в', 'на', 'я', 'ты', 'это', 'что',
])

export function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[‘’ʻʼ`']/g, '')
    .split(/[^\p{L}\p{N}]+/u)
    .filter((t) => t.length > 1 && !STOP.has(t))
}

export function scoreMemory(item: MemoryItem, query: string): number {
  const q = tokenize(query)
  if (!q.length) return 0
  const doc = tokenize(`${item.text} ${item.tags.join(' ')} ${item.category}`)
  if (!doc.length) return 0
  let hits = 0
  for (const t of q) {
    if (doc.includes(t)) hits += 1
    // O'zbek tilidagi qo'shimchalar uchun: "loyihamni" ~ "loyiha"
    else if (t.length >= 4 && doc.some((d) => d.length >= 4 && (d.startsWith(t.slice(0, 4)) || t.startsWith(d.slice(0, 4))))) hits += 0.5
  }
  return hits / q.length
}

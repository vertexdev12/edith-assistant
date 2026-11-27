// Doimiy xotira: foydalanuvchi haqidagi faktlar, afzalliklar, loyihalar.
// Saqlash platform bridge orqali (desktop: userData/memory.json, web: localStorage).
import { platform } from '../platform'
import type { MemoryCategory, MemoryItem } from '../../types/bridge'
import { scoreMemory, tokenize } from './relevance'

const uid = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`

class MemoryService {
  private cache: MemoryItem[] | null = null

  constructor() {
    platform.on('memory-changed', () => (this.cache = null))
  }

  async list(): Promise<MemoryItem[]> {
    if (!this.cache) this.cache = await platform.memoryList()
    return [...this.cache].sort((a, b) => b.createdAt - a.createdAt)
  }

  private async persist(items: MemoryItem[]) {
    this.cache = items
    await platform.memorySave(items)
  }

  async add(input: { text: string; category?: MemoryCategory; tags?: string[]; importance?: number }) {
    const items = await this.list()
    const text = input.text.trim()
    if (!text) throw new Error('Bo‘sh xotira yozuvi')
    // Deyarli bir xil yozuv bo'lsa — yangilaymiz, dublikat qilmaymiz
    const norm = tokenize(text).join(' ')
    const dup = items.find((m) => tokenize(m.text).join(' ') === norm)
    if (dup) {
      dup.lastUsedAt = Date.now()
      dup.importance = Math.max(dup.importance, input.importance ?? dup.importance)
      await this.persist(items)
      return dup
    }
    const item: MemoryItem = {
      id: uid(),
      text,
      category: input.category ?? 'fact',
      tags: input.tags ?? [],
      importance: Math.min(5, Math.max(1, Math.round(input.importance ?? 3))),
      createdAt: Date.now(),
      lastUsedAt: Date.now(),
    }
    await this.persist([...items, item])
    return item
  }

  async remove(idOrQuery: string): Promise<MemoryItem[]> {
    const items = await this.list()
    let removed = items.filter((m) => m.id === idOrQuery)
    if (!removed.length) {
      // id bo'lmasa — matn bo'yicha eng mos yozuv(lar)ni o'chiramiz
      const hits = await this.search(idOrQuery, 3)
      removed = hits.filter((h) => h.score >= 0.5).map((h) => h.item).slice(0, 1)
    }
    if (!removed.length) return []
    const ids = new Set(removed.map((r) => r.id))
    await this.persist(items.filter((m) => !ids.has(m.id)))
    return removed
  }

  async clear() {
    await this.persist([])
  }

  async search(query: string, limit = 5) {
    const items = await this.list()
    return items
      .map((item) => ({ item, score: scoreMemory(item, query) }))
      .filter((r) => r.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, limit)
  }

  /**
   * Har bir so'rov uchun Gemini'ga yuboriladigan eng dolzarb xotiralar:
   * so'rovga mosligi + muhimligi + yaqinda ishlatilgani bo'yicha.
   */
  async relevantFor(query: string, limit: number): Promise<MemoryItem[]> {
    const items = await this.list()
    const now = Date.now()
    const ranked = items
      .map((item) => {
        const rel = scoreMemory(item, query)
        const recency = Math.exp(-(now - item.lastUsedAt) / (1000 * 60 * 60 * 24 * 14)) // ~2 hafta
        return { item, score: rel * 2 + item.importance * 0.25 + recency * 0.3 }
      })
      .sort((a, b) => b.score - a.score)
      .slice(0, limit)
      .map((r) => r.item)

    // Tanlangan xotiralarning "oxirgi ishlatilgan" vaqtini yangilaymiz (fon rejimida)
    if (ranked.length) {
      const ids = new Set(ranked.filter((m) => scoreMemory(m, query) > 0).map((m) => m.id))
      if (ids.size) {
        const updated = items.map((m) => (ids.has(m.id) ? { ...m, lastUsedAt: now } : m))
        void this.persist(updated)
      }
    }
    return ranked
  }
}

export const memoryService = new MemoryService()

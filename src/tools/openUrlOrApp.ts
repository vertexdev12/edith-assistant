import { defineTool, type ToolContext } from './types'

type Args = { target: string; kind: 'url' | 'app' }

function isTrustedUrl(target: string, ctx: ToolContext) {
  try {
    const url = new URL(/^[a-z]+:\/\//i.test(target) ? target : `https://${target}`)
    if (url.protocol !== 'https:') return false
    const host = url.hostname.toLowerCase()
    return ctx.settings.trustedDomains.some((d) => host === d || host.endsWith(`.${d}`))
  } catch {
    return false
  }
}

export const openUrlOrAppTool = defineTool<Args>({
  name: 'open_url_or_app',
  description:
    "Brauzerda havola ochadi yoki ruxsat etilgan ro'yxatdagi dasturni ishga tushiradi. " +
    "kind='url' bo'lsa target — to'liq URL yoki domen; kind='app' bo'lsa target — sozlamalardagi dastur nomi. " +
    'Qidiruv uchun https://www.google.com/search?q=... dan foydalaning.',
  parametersSchema: {
    type: 'object',
    properties: {
      target: { type: 'string', description: 'URL yoki dastur nomi' },
      kind: { type: 'string', enum: ['url', 'app'], description: 'Nimani ochish' },
    },
    required: ['target', 'kind'],
  },
  // Ishonchli domenlar tasdiqsiz; dasturlar va boshqa saytlar — tasdiq bilan
  requiresConfirmation: (args, ctx) => args.kind === 'app' || !isTrustedUrl(args.target, ctx),
  hudLabel: (a) => (a.kind === 'app' ? `Dastur: ${a.target}` : `Ochilmoqda: ${a.target}`),
  async execute(args, ctx) {
    const res = await ctx.platform.open({ target: args.target, kind: args.kind })
    return { ok: res.ok, data: res, error: res.ok ? undefined : res.message, summary: res.message }
  },
})

import { defineTool } from './types'

export const captureScreenTool = defineTool<{ question?: string }>({
  name: 'capture_screen_and_analyze',
  description:
    "Foydalanuvchining joriy ekranini rasmga oladi va tahlil qiladi. Foydalanuvchi ekrandagi narsa, xato, oyna, kod, rasm va h.k. haqida so'raganda ishlating.",
  parametersSchema: {
    type: 'object',
    properties: {
      question: {
        type: 'string',
        description: 'Ekran haqida aniq savol (masalan: "bu xato nimani anglatadi?")',
      },
    },
  },
  requiresConfirmation: false,
  hudLabel: () => 'Ekranni ko‘ryapman…',
  async execute(args, ctx) {
    const image = await ctx.platform.captureScreen()
    const question = args.question?.trim() || ctx.userRequest || 'Ekranda nima borligini qisqacha tushuntir.'
    const analysis = await ctx.analyzeImage(image, question)
    return { ok: true, data: { analysis }, summary: 'Ekran tahlil qilindi' }
  },
})

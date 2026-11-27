/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Faqat web demo uchun, ixtiyoriy. Diqqat: build'ga ochiq holda kiritiladi! */
  readonly VITE_GEMINI_API_KEY?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}

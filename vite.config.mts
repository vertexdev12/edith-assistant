import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import electron from 'vite-plugin-electron/simple'
import type { Plugin } from 'vite'

// Production build'ga qat'iy Content-Security-Policy qo'shadi
// (dev rejimida Vite HMR inline skriptlari uchun qo'shilmaydi).
const CSP =
  "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; " +
  "img-src 'self' data: blob:; media-src 'self' blob: data:; " +
  "connect-src 'self' blob: data: https://generativelanguage.googleapis.com; worker-src 'self' blob:"

function cspPlugin(): Plugin {
  return {
    name: 'edith-csp',
    apply: 'build',
    transformIndexHtml: (html) =>
      html.replace('<head>', `<head>\n    <meta http-equiv="Content-Security-Policy" content="${CSP}" />`),
  }
}

// `npm run dev`      -> Electron desktop app
// `npm run dev:web`  -> faqat brauzer (web demo) rejimi, Electron'siz
export default defineConfig(({ mode }) => {
  const isWeb = mode === 'web'
  return {
    base: './',
    plugins: [
      react(),
      tailwindcss(),
      cspPlugin(),
      ...(isWeb
        ? []
        : [
            electron({
              main: { entry: 'electron/main.ts' },
              preload: { input: 'electron/preload.ts' },
            }),
          ]),
    ],
    build: { outDir: 'dist', chunkSizeWarningLimit: 2000 },
    // Railway kabi hostinglarda `vite preview` tashqi domenni bloklamasligi uchun
    preview: { allowedHosts: true },
  }
})

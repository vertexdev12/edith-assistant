// Minimal .env o'quvchi (qo'shimcha dependency'siz).
// Loyiha ildizidagi .env faylidan KEY=VALUE juftliklarini process.env ga yuklaydi.
import fs from 'node:fs'
import path from 'node:path'

export function loadDotEnv(dirs: string[]) {
  for (const dir of dirs) {
    const file = path.join(dir, '.env')
    if (!fs.existsSync(file)) continue
    for (const line of fs.readFileSync(file, 'utf-8').split(/\r?\n/)) {
      const m = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/)
      if (!m) continue
      const [, key, rawValue] = m
      const value = rawValue.replace(/^['"]|['"]$/g, '')
      if (process.env[key] === undefined) process.env[key] = value
    }
    return
  }
}

import { createRoot } from 'react-dom/client'
import App from './App'
import { isDesktop } from './services/platform'
import './index.css'

if (!isDesktop) document.body.classList.add('web-mode')

// StrictMode ataylab ishlatilmaydi: u effektlarni ikki marta ishga tushiradi va
// mikrofon / WebGL kontekstini keraksiz qayta yaratadi.
createRoot(document.getElementById('root')!).render(<App />)

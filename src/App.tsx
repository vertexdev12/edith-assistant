import { useEffect, useState } from 'react'
import { AssistantView } from './components/AssistantView'
import { SettingsWindow } from './components/settings/SettingsWindow'
import { orchestrator } from './services/assistant/Orchestrator'
import { platform } from './services/platform'
import { useAssistant } from './state/assistantStore'
import type { Settings } from './types/bridge'

const useHashRoute = () => {
  const [hash, setHash] = useState(location.hash)
  useEffect(() => {
    const on = () => setHash(location.hash)
    window.addEventListener('hashchange', on)
    return () => window.removeEventListener('hashchange', on)
  }, [])
  return hash
}

export default function App() {
  const route = useHashRoute()
  const isSettings = route.startsWith('#/settings')

  useEffect(() => {
    document.body.classList.toggle('transparent-body', !isSettings)
    if (isSettings) return
    // Asosiy oyna: sozlamalarni yuklab, orkestratorni ishga tushiramiz
    const apply = (s: Settings) => {
      useAssistant.getState().setSettings(s)
      orchestrator.updateSettings(s)
    }
    void platform.getSettings().then((s) => {
      useAssistant.getState().setSettings(s)
      void orchestrator.init(s)
    })
    return platform.on('settings-changed', (s) => apply(s as Settings))
  }, [isSettings])

  return isSettings ? <SettingsWindow /> : <AssistantView />
}

import { useState, useEffect } from 'react'

export function useInstallPrompt() {
  const [promptEvent, setPromptEvent] = useState(null)
  const [installed, setInstalled]     = useState(false)

  useEffect(() => {
    // Capturar el evento antes de que el browser muestre el banner nativo
    const handler = (e) => {
      e.preventDefault()
      setPromptEvent(e)
    }
    window.addEventListener('beforeinstallprompt', handler)

    // Detectar si ya está instalada
    const mq = window.matchMedia('(display-mode: standalone)')
    if (mq.matches) setInstalled(true)
    const mqHandler = (e) => { if (e.matches) setInstalled(true) }
    mq.addEventListener('change', mqHandler)

    // Detectar instalación exitosa
    window.addEventListener('appinstalled', () => {
      setInstalled(true)
      setPromptEvent(null)
    })

    return () => {
      window.removeEventListener('beforeinstallprompt', handler)
      mq.removeEventListener('change', mqHandler)
    }
  }, [])

  async function install() {
    if (!promptEvent) return false
    promptEvent.prompt()
    const { outcome } = await promptEvent.userChoice
    setPromptEvent(null)
    return outcome === 'accepted'
  }

  return {
    canInstall: !!promptEvent && !installed,
    installed,
    install,
  }
}

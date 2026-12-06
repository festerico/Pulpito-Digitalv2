import { useCallback } from 'react'
import { flushSync } from 'react-dom'

/**
 * Envuelve el cambio de tema (darkMode) con la View Transitions API
 * para producir el efecto de wipe diagonal (polygon) definido en app.css.
 *
 * flushSync es necesario: startViewTransition captura el "antes" y el
 * "después" del DOM sincrónicamente. Sin flushSync, el setState de React
 * queda batcheado y la captura del nuevo estado llega tarde o vacía.
 *
 * Fallback silencioso: si el navegador no soporta la API, o el usuario
 * tiene activado "reducir movimiento", el tema cambia sin animación.
 */
export function useThemeTransition(setDarkMode) {
  return useCallback(() => {
    const supportsVT = !!document.startViewTransition
    const reducedMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)'
    ).matches

    if (!supportsVT || reducedMotion) {
      setDarkMode(d => !d)
      return
    }

    document.startViewTransition(() => {
      flushSync(() => {
        setDarkMode(d => !d)
      })
    })
  }, [setDarkMode])
}

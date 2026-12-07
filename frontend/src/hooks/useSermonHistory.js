import { useCallback, useEffect, useRef } from 'react'
import { addSermonVersion, getSermonVersions, pruneSermonVersions } from '../lib/db'
import { countWords } from '../components/SermonUtils.js'
import { docTitle } from '../utils/exportMarkdown'

const IDLE_MS = 90_000 // se toma una versión cuando dejás de escribir 90 s…
const MIN_GAP_MS = 5 * 60_000 // …y como mucho una cada 5 min (salvo manuales y de seguridad)
const SWITCH_GRACE_MS = 1_500 // tras cambiar de sermón, el editor tarda en cargar el contenido nuevo
const KEEP = 40

/**
 * Historial local de versiones del sermón que se está editando (IndexedDB).
 *
 * Seguridad contra cruces entre sermones (mismo cuidado que useSermonAutoSave):
 * la clave y el contenido se leen juntos y de forma síncrona al tomar la
 * instantánea; el temporizador se descarta si cambió el sermón; y durante un
 * instante tras cambiar de sermón no se toma ninguna.
 *
 * @returns {{ snapshot: (reason?: string, opts?: {force?: boolean}) => Promise<number|null> }}
 *   snapshot devuelve el id de la versión creada, o null si no había nada nuevo que guardar.
 */
export function useSermonHistory(editor, sermonId) {
  const key = sermonId || 'new'
  const keyRef = useRef(key)
  const lastRef = useRef({ at: 0, json: '' })
  const switchedAtRef = useRef(0)
  const timerRef = useRef(null)

  useEffect(() => {
    keyRef.current = key
    lastRef.current = { at: 0, json: '' }
    switchedAtRef.current = Date.now()
    clearTimeout(timerRef.current)
  }, [key])

  const snapshot = useCallback(
    async (reason = 'auto', { force = false } = {}) => {
      if (!editor || editor.isDestroyed) return null
      if (Date.now() - switchedAtRef.current < SWITCH_GRACE_MS) return null
      const sermonKey = keyRef.current
      const content = editor.getJSON()
      const json = JSON.stringify(content)
      const words = countWords(editor.getText())
      if (words === 0) return null
      if (!force && json === lastRef.current.json) return null

      const latest = (await getSermonVersions(sermonKey))[0]
      if (latest && JSON.stringify(latest.content) === json) {
        lastRef.current = { at: Date.now(), json }
        return null
      }
      const id = await addSermonVersion({ sermonKey, content, title: docTitle(content), words, reason })
      lastRef.current = { at: Date.now(), json }
      pruneSermonVersions(sermonKey, KEEP).catch(() => {})
      return id
    },
    [editor],
  )

  useEffect(() => {
    if (!editor) return
    const due = () => !lastRef.current.json || Date.now() - lastRef.current.at >= MIN_GAP_MS
    const onUpdate = () => {
      clearTimeout(timerRef.current)
      const scheduledFor = keyRef.current
      timerRef.current = setTimeout(() => {
        if (scheduledFor === keyRef.current && due()) snapshot('auto')
      }, IDLE_MS)
    }
    const onHide = () => {
      if (document.visibilityState === 'hidden' && Date.now() - lastRef.current.at >= 60_000) snapshot('auto')
    }
    editor.on('update', onUpdate)
    document.addEventListener('visibilitychange', onHide)
    return () => {
      editor.off('update', onUpdate)
      document.removeEventListener('visibilitychange', onHide)
      clearTimeout(timerRef.current)
    }
  }, [editor, snapshot])

  return { snapshot }
}

import { useState, useRef, useCallback } from 'react'
import { saveSermon } from '../services/sermons'

const DEBOUNCE_MS = 2500   // esperar 2.5s después del último cambio
const SAVED_LABEL_MS = 3000 // cuánto mostrar "Guardado ✓" antes de limpiar

/**
 * Hook que encapsula la lógica de auto-guardado a Supabase.
 *
 * saveStatus:
 *   'idle'    → sin cambios pendientes
 *   'pending' → hay cambios sin guardar, esperando el debounce
 *   'saving'  → guardando ahora mismo
 *   'saved'   → confirmado en Supabase
 *   'queued'  → guardado localmente, pero todavía NO confirmado en la nube
 *               (falló el intento online, o no hay conexión)
 *   'error'   → no se pudo guardar ni en Supabase ni localmente — riesgo
 *               real de pérdida de contenido
 *
 * Seguridad contra cruce de sermones:
 * Cada guardado pendiente queda "etiquetado" con el id del sermón (o el id
 * local temporal) que tenía en el momento en que se tipeó — NO se guarda
 * usando el id "actual" leído recién cuando el timer dispara. Si llega un
 * triggerSave() para un sermón distinto al que estaba en cola, el guardado
 * viejo se dispara de inmediato bajo SU propio id antes de ser reemplazado.
 * Esto funciona incluso si algún lugar del código cambia de sermón sin
 * llamar a flushPendingSave() — es una segunda red de seguridad, no
 * depende de que quien llama se acuerde de nada.
 *
 * Uso:
 *   const { saveStatus, currentSermonId, triggerSave, setCurrentSermonId } =
 *     useSermonAutoSave(user?.id)
 *
 *   // Llamar en el onUpdate del editor:
 *   triggerSave(editorJson, titleString)
 */
export function useSermonAutoSave(userId) {
  const [saveStatus, setSaveStatus]           = useState('idle')
  const [currentSermonId, setCurrentSermonId] = useState(null)

  const debounceRef       = useRef(null)
  const sermonIdRef       = useRef(null)   // id real confirmado en Supabase del sermón que se está editando ahora
  const localPendingIdRef = useRef(null)   // id temporal mientras un sermón nuevo no confirma id real en Supabase
  const labelTimerRef     = useRef(null)
  const userIdRef         = useRef(userId)
  userIdRef.current = userId

  // Mientras esto es false, triggerSave no hace nada. Se pone en true recién
  // cuando queda claro a qué sermón (o "a ninguno, es nuevo") pertenece lo
  // que se está editando — evita que algo dispare un guardado durante la
  // breve ventana en que el editor ya está listo pero todavía no llegó la
  // respuesta de loadLastSermon(). Sin esto, ese guardado quedaba con id
  // null, y apenas llegaba el sermón real la protección de "sermón
  // distinto" lo tomaba como un cambio de sermón y lo guardaba como uno
  // nuevo — creando un duplicado en cada apertura de la app.
  const readyRef = useRef(false)

  // Instantánea de lo próximo a guardarse: a qué sermón pertenece
  // (sermonId/localId tal como estaban en el momento de tipear) + el
  // contenido y título de ESE momento. Nunca se reemplaza por el id
  // "actual" al momento de disparar el guardado.
  const pendingRef = useRef(null)

  // Mantener la ref sincronizada con el estado
  const updateId = useCallback((id) => {
    sermonIdRef.current = id
    localPendingIdRef.current = null // ya hay id real, no hace falta el temporal
    readyRef.current = true // a partir de acá ya sabemos a qué sermón (o "nuevo") pertenece lo que se edite
    setCurrentSermonId(id)
  }, [])

  // Para el caso de un usuario sin ningún sermón todavía: loadLastSermon()
  // resuelve con null y nadie llama a updateId — sin esto, el autosave
  // quedaría bloqueado para siempre en esa cuenta.
  const markReady = useCallback(() => {
    readyRef.current = true
  }, [])

  // Lógica real de guardado — recibe una instantánea ya etiquetada, no lee
  // nada "actual" del estado global. Así el resultado siempre corresponde
  // al sermón correcto, sin importar qué sermón esté abierto para cuando
  // la llamada a Supabase termine de resolver.
  const doSave = useCallback(async (snapshot) => {
    const { sermonId, localId, content, title, contentText } = snapshot
    setSaveStatus('saving')
    try {
      const result = await saveSermon({
        id: sermonId,
        localId,
        title: title || 'Sin título',
        content,
        contentText,
        userId: userIdRef.current,
      })

      // Si mientras esta llamada estaba en vuelo la app ya pasó a otro
      // sermón, este resultado pertenece al anterior: se guardó bien,
      // pero no debe pisar el estado visual del sermón que se ve ahora.
      const stillCurrent =
        (sermonId != null && sermonIdRef.current === sermonId) ||
        (sermonId == null && localPendingIdRef.current === localId)

      if (result.synced) {
        if (stillCurrent) {
          if (!sermonIdRef.current) updateId(result.id)
          setSaveStatus('saved')
          labelTimerRef.current = setTimeout(() => setSaveStatus('idle'), SAVED_LABEL_MS)
        }
      } else {
        if (stillCurrent) {
          if (!sermonIdRef.current) localPendingIdRef.current = result.id
          setSaveStatus('queued')
        }
      }
    } catch (err) {
      console.error('Error guardando sermón:', err)
      if (sermonIdRef.current === sermonId) setSaveStatus('error')
    }
  }, [updateId])

  const triggerSave = useCallback((content, title, contentText) => {
    if (!userIdRef.current) return
    if (!readyRef.current) return // todavía no sabemos a qué sermón pertenece esto — no arriesgar un duplicado

    const targetSermonId = sermonIdRef.current
    const targetLocalId  = localPendingIdRef.current

    // Red de seguridad: si lo que había en cola pertenece a OTRO sermón
    // del que se está por programar ahora, es que cambiamos de sermón sin
    // vaciar la cola antes (algún flujo se olvidó de llamar a
    // flushPendingSave). En vez de perderlo, se dispara ya mismo bajo su
    // propio id, antes de reemplazarlo por lo nuevo.
    if (pendingRef.current) {
      const prev = pendingRef.current
      const sameSermon = prev.sermonId === targetSermonId && prev.localId === targetLocalId
      if (!sameSermon) {
        console.warn('[useSermonAutoSave] Cambio de sermón detectado con guardado pendiente sin vaciar — guardando el anterior de emergencia.')
        if (debounceRef.current) { clearTimeout(debounceRef.current); debounceRef.current = null }
        doSave(prev)
      }
    }

    pendingRef.current = { sermonId: targetSermonId, localId: targetLocalId, content, title, contentText }

    if (debounceRef.current) clearTimeout(debounceRef.current)
    if (labelTimerRef.current) clearTimeout(labelTimerRef.current)

    setSaveStatus('pending')

    debounceRef.current = setTimeout(() => {
      debounceRef.current = null
      const snapshot = pendingRef.current
      pendingRef.current = null
      doSave(snapshot)
    }, DEBOUNCE_MS)
  }, [doSave])

  // Si hay un guardado esperando su turno (debounce todavía sin disparar),
  // lo ejecuta YA en vez de esperar. Se sigue llamando explícitamente antes
  // de cambiar de sermón (mejor UX: se espera a que termine antes de
  // mostrar el sermón nuevo) — la red de seguridad de arriba es el
  // respaldo para cuando algún flujo se olvida de hacerlo.
  const flushPendingSave = useCallback(async () => {
    if (!debounceRef.current) return // no había nada pendiente
    clearTimeout(debounceRef.current)
    debounceRef.current = null
    const snapshot = pendingRef.current
    pendingRef.current = null
    if (snapshot) await doSave(snapshot)
  }, [doSave])

  // Llamado desde afuera (App.jsx) cuando el mecanismo de reconexión logra
  // sincronizar guardados pendientes — pasa 'queued' a 'saved' para que el
  // aviso ámbar no quede pegado en pantalla después de volver a estar online.
  const markSynced = useCallback(() => {
    setSaveStatus('saved')
    if (labelTimerRef.current) clearTimeout(labelTimerRef.current)
    labelTimerRef.current = setTimeout(() => setSaveStatus('idle'), SAVED_LABEL_MS)
  }, [])

  return {
    saveStatus, currentSermonId, setCurrentSermonId: updateId,
    triggerSave, markSynced, flushPendingSave, markReady,
  }
}

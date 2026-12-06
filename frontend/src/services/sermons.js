import { supabase } from '../lib/supabase'
import {
  cacheSermon,
  getCachedSermon,
  getCachedSermons,
  addPendingSave,
  getPendingSaves,
  removePendingSave,
} from '../lib/db'

// ── Helpers ───────────────────────────────────────────────────────────────────

const isOnline = () => navigator.onLine

/** Carga el último sermón editado por el usuario */
export async function loadLastSermon(userId) {
  if (isOnline()) {
    const { data, error } = await supabase
      .from('sermons')
      .select('id, title, content, draft, created_at, updated_at, user_id')
      .eq('user_id', userId)
      .order('updated_at', { ascending: false })
      .limit(1)
      .single()

    if (!error && data) {
      cacheSermon(data)
      return data
    }
  }

  const cached = await getCachedSermons()
  if (cached.length > 0) {
    return cached.sort((a, b) =>
      new Date(b.updated_at || b.cachedAt) - new Date(a.updated_at || a.cachedAt)
    )[0]
  }
  return null
}

/** Lista todos los sermones del usuario */
export async function listSermons(userId) {
  if (isOnline()) {
    const { data, error } = await supabase
      .from('sermons')
      .select('id, title, created_at, updated_at')
      .eq('user_id', userId)
      .order('updated_at', { ascending: false })

    if (!error && data) {
      data.forEach(s => cacheSermon({ ...s, content: undefined }))
      return data
    }
  }

  const cached = await getCachedSermons()
  return cached
    .filter(s => s.user_id === userId || !s.user_id)
    .sort((a, b) =>
      new Date(b.updated_at || b.cachedAt) - new Date(a.updated_at || a.cachedAt)
    )
    .map(s => ({ id: s.id, title: s.title, created_at: s.created_at, updated_at: s.updated_at }))
}

/** Carga un sermón completo por id */
export async function loadSermon(id) {
  if (isOnline()) {
    const { data, error } = await supabase
      .from('sermons')
      .select('id, title, content, draft, created_at, updated_at, user_id')
      .eq('id', id)
      .single()

    if (!error && data) {
      cacheSermon(data)
      return data
    }
  }

  const cached = await getCachedSermon(id)
  if (cached) return cached
  throw new Error('Sermón no disponible sin conexión')
}

/**
 * Guarda con fallback offline.
 * Online y confirmado en Supabase → { id, synced: true }
 * Offline, o falló el intento online → se encola localmente → { id, synced: false }
 *
 * Importante: un fallo del intento online (RLS, red inestable, sesión vencida,
 * etc.) NO es lo mismo que estar offline — pero antes se trataban igual y el
 * resultado se reportaba como guardado exitoso. Ahora synced=false cubre
 * ambos casos por igual (la app no necesita distinguirlos), y quien llama
 * a esta función es responsable de mostrarle al usuario que todavía no
 * está confirmado en la nube.
 */
export async function saveSermon({ id, localId, title, content, contentText, userId, draft }) {
  if (isOnline()) {
    try {
      let savedId = id
      if (id) {
        const { error } = await supabase
          .from('sermons')
          .update({ title, content, content_text: contentText, updated_at: new Date().toISOString() })
          .eq('id', id)
        if (error) throw error
      } else {
        const { data, error } = await supabase
          .from('sermons')
          .insert({ title, content, content_text: contentText, user_id: userId })
          .select('id')
          .single()
        if (error) throw error
        savedId = data.id
      }
      cacheSermon({ id: savedId, title, content, draft, user_id: userId, updated_at: new Date().toISOString() })
      return { id: savedId, synced: true }
    } catch (err) {
      console.warn('[saveSermon] Falló el guardado online, se encola localmente:', err.message)
      // No hacemos `return` acá a propósito: cae al fallback de abajo,
      // que nunca pierde el contenido aunque Supabase haya fallado.
    }
  }

  // Offline, o falló el intento online de arriba: encolar localmente.
  // Usamos un id local estable (reutilizado entre reintentos vía `localId`,
  // no uno nuevo en cada llamada) para no fragmentar el caché en varias
  // entradas huérfanas de un mismo sermón nuevo que todavía no tiene id real.
  const fallbackId = id || localId || `pending-${Date.now()}`
  try {
    await addPendingSave({ sermonId: id || null, localId: fallbackId, title, content, contentText, userId })
    await cacheSermon({
      id: fallbackId,
      title, content, draft, user_id: userId,
      updated_at: new Date().toISOString(),
    })
  } catch (dbErr) {
    // Ni Supabase ni el guardado local funcionaron: acá sí hay riesgo real
    // de pérdida de contenido, y quien llama tiene que enterarse.
    console.error('[saveSermon] Error crítico: no se pudo guardar ni online ni localmente', dbErr)
    throw dbErr
  }
  return { id: fallbackId, synced: false }
}

/**
 * Busca dentro de tus propios sermones — "¿ya prediqué sobre esto?".
 * Usa la búsqueda de texto completo de Postgres (columna generada
 * search_vector, ver sermon_search.sql) — rápida aunque haya años de
 * sermones acumulados, porque solo viaja lo que hace falta mostrar.
 * Sin conexión no funciona (no tiene sentido cachear todo el archivo
 * histórico solo para esto) — devuelve [] en ese caso, no rompe nada.
 */
export async function searchSermons(userId, query) {
  if (!isOnline() || !query || query.trim().length < 2) return []

  const { data, error } = await supabase
    .from('sermons')
    .select('id, title, content_text, created_at, updated_at')
    .eq('user_id', userId)
    .textSearch('search_vector', query.trim(), { type: 'websearch', config: 'spanish' })
    .order('updated_at', { ascending: false })
    .limit(30)

  if (error) {
    console.warn('[searchSermons] Error buscando:', error.message)
    return []
  }

  // Recorte corto alrededor de dónde aparece el término, para mostrar
  // contexto sin mandar el sermón entero a la lista de resultados.
  const terms = query.trim().toLowerCase().split(/\s+/).filter(Boolean)
  return (data || []).map(s => {
    const text = s.content_text || ''
    const lower = text.toLowerCase()
    let idx = -1
    for (const t of terms) {
      idx = lower.indexOf(t)
      if (idx !== -1) break
    }
    const start = Math.max(0, idx - 60)
    const excerpt = idx === -1
      ? text.slice(0, 140)
      : (start > 0 ? '…' : '') + text.slice(start, start + 200) + (start + 200 < text.length ? '…' : '')
    return { id: s.id, title: s.title, excerpt, updated_at: s.updated_at, created_at: s.created_at }
  })
}


/**
 * Sincroniza guardados pendientes al volver online.
 */
export async function syncPendingSaves() {
  if (!isOnline()) return { synced: 0, failed: 0 }

  const pending = await getPendingSaves()
  let synced = 0, failed = 0

  for (const save of pending) {
    try {
      if (save.sermonId) {
        await supabase
          .from('sermons')
          .update({ title: save.title, content: save.content, updated_at: new Date().toISOString() })
          .eq('id', save.sermonId)
      } else {
        await supabase
          .from('sermons')
          .insert({ title: save.title, content: save.content, user_id: save.userId })
      }
      await removePendingSave(save.localId)
      synced++
    } catch (err) {
      console.error('Error sincronizando:', err)
      failed++
    }
  }

  return { synced, failed }
}

/** Elimina un sermón (y su draft al hacerlo por cascade en Supabase) */
export async function deleteSermon(id) {
  const { error } = await supabase.from('sermons').delete().eq('id', id)
  if (error) throw error
}

/**
 * Guarda solo el draft de un sermón existente.
 * Se llama independientemente del autosave del contenido.
 * Devuelve { synced }: true si quedó confirmado en Supabase, false si solo
 * quedó en localStorage (sin conexión, o falló el guardado online) — quien
 * llama debe reflejar esa diferencia en la interfaz, no asumir éxito.
 */
export async function saveDraft(sermonId, draftText) {
  if (!sermonId) {
    // Sermón nuevo aún no guardado — usar localStorage como fallback temporal
    localStorage.setItem('draft_pending', draftText)
    return { synced: false }
  }
  localStorage.setItem(`draft_${sermonId}`, draftText) // caché local inmediata
  if (!isOnline()) return { synced: false }
  const { error } = await supabase
    .from('sermons')
    .update({ draft: draftText })
    .eq('id', sermonId)
  if (error) {
    console.warn('[saveDraft] Error guardando draft:', error.message)
    return { synced: false }
  }
  return { synced: true }
}

/**
 * Limpia el draft de un sermón.
 * Se llama al borrar el sermón para limpiar también el localStorage.
 */
export function clearDraftCache(sermonId) {
  if (sermonId) localStorage.removeItem(`draft_${sermonId}`)
  localStorage.removeItem('draft_pending')
}

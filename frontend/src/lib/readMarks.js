// Marcas efímeras del modo "Pantalla" (resaltados, subrayados y notas).
//
// Viven SOLO en memoria del módulo: sobreviven mientras la app esté abierta
// (cerrar y reabrir "Pantalla", cambiar de pestaña o de panel), pero no se
// escriben en Supabase, localStorage ni IndexedDB. Recargar la página, cerrar
// la app o cerrar sesión las borra.
//
// Se guardan por sermón (clave = id del sermón, o 'new' si aún no se guardó).
// Los resaltados se anclan a la posición de cada palabra, así que llevan una
// "huella" del texto: si el sermón cambió desde que se marcó, los resaltados
// se descartan (apuntarían a palabras equivocadas). Las notas se conservan
// porque se anclan a una fracción del alto, no a palabras.

const store = new Map() // sermonKey → { fp, notes, wordHighlights }

// Hash corto (djb2) del texto del sermón.
export function textFingerprint(text) {
  let h = 5381
  const s = text || ''
  for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0
  return `${s.length}:${(h >>> 0).toString(36)}`
}

export function getReadMarks(sermonKey, fp) {
  const saved = store.get(sermonKey)
  if (!saved) return { notes: [], wordHighlights: {} }
  return {
    notes: saved.notes,
    wordHighlights: saved.fp === fp ? saved.wordHighlights : {},
  }
}

export function setReadMarks(sermonKey, fp, { notes, wordHighlights }) {
  if (!notes.length && !Object.keys(wordHighlights).length) store.delete(sermonKey)
  else store.set(sermonKey, { fp, notes, wordHighlights })
}

export function clearReadMarks() {
  store.clear()
}

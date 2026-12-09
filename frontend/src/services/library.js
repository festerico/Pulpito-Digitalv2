import { supabase } from '../lib/supabase'
import { BOOKS } from '../data/books'

// Fragmentos de la biblioteca personal que citan un pasaje.
// Las referencias se guardan como 'libro.cap.vers' y 'libro.cap' (ver scripts/biblioteca).
// RLS: cada usuario solo ve sus propios fragmentos.
const COLS = 'id, pagina, seccion, texto, refs, biblioteca_fuentes(titulo, autor)'

export async function findLibraryMatches(usfm, chapter, verse) {
  const libro = BOOKS.find(b => b.usfm === usfm)?.n
  if (!libro) return { alcance: 'versiculo', items: [] }

  const consultar = async ref => {
    const { data, error } = await supabase.from('biblioteca_fragmentos')
      .select(COLS).contains('refs', [ref])
      .order('fuente_id').order('pagina').limit(30)
    if (error) throw error
    return data ?? []
  }

  let items = await consultar(`${libro}.${chapter}.${verse}`)
  let alcance = 'versiculo'
  if (!items.length) { items = await consultar(`${libro}.${chapter}`); alcance = 'capitulo' }
  return { alcance, items }
}

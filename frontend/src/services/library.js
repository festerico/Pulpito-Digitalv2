import { supabase } from '../lib/supabase'
import { BOOKS } from '../data/books'

// Fragmentos de la biblioteca personal que citan un pasaje.
// Las referencias se guardan como 'libro.cap.vers' y 'libro.cap' (ver scripts/biblioteca).
// RLS: cada usuario solo ve sus propios fragmentos.
const COLS = 'id, fuente_id, pagina, seccion, texto, refs, biblioteca_fuentes(titulo, autor)'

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

// Página completa (todas las partes de esa página, en orden).
function unirPagina(filas) {
  if (!filas?.length) return null
  return { pagina: filas[0].pagina, seccion: filas[0].seccion, texto: filas.map(f => f.texto).join('\n\n') }
}

export async function fetchLibraryPage(fuenteId, pagina) {
  const { data, error } = await supabase.from('biblioteca_fragmentos')
    .select('pagina, parte, seccion, texto').eq('fuente_id', fuenteId).eq('pagina', pagina).order('parte')
  if (error) throw error
  return unirPagina(data)
}

// Página anterior (dir = -1) o siguiente (dir = 1) con texto. Salta páginas en blanco.
export async function fetchAdjacentLibraryPage(fuenteId, pagina, dir) {
  const q = supabase.from('biblioteca_fragmentos')
    .select('pagina, parte, seccion, texto').eq('fuente_id', fuenteId)
  const { data, error } = await (dir > 0 ? q.gt('pagina', pagina) : q.lt('pagina', pagina))
    .order('pagina', { ascending: dir > 0 }).order('parte').limit(8)
  if (error) throw error
  if (!data?.length) return null
  const filas = data.filter(f => f.pagina === data[0].pagina).sort((a, b) => a.parte - b.parte)
  return unirPagina(filas)
}

import { supabase } from '../lib/supabase'
import { BOOKS } from '../data/books'
import { apiFetch } from './api'
import { API_URL } from '../config'
import { citaHtml, resumenHtml } from '../utils/libraryText'

// Fragmentos de la biblioteca personal que citan un pasaje.
// Las referencias se guardan como 'libro.cap.vers' y 'libro.cap' (ver scripts/biblioteca).
// RLS: cada usuario solo ve sus propios fragmentos.
const COLS = 'id, fuente_id, pagina, seccion, texto, refs, biblioteca_fuentes(titulo, autor)'

export async function findLibraryMatches(usfm, chapter, verse) {
  const libro = BOOKS.find(b => b.usfm === usfm)?.n
  if (!libro) return { alcance: 'versiculo', items: [], ref: null }

  const consultar = async ref => {
    const { data, error } = await supabase.from('biblioteca_fragmentos')
      .select(COLS).contains('refs', [ref])
      .order('fuente_id').order('pagina').limit(30)
    if (error) throw error
    return data ?? []
  }

  let ref = `${libro}.${chapter}.${verse}`
  let items = await consultar(ref)
  let alcance = 'versiculo'
  if (!items.length) { ref = `${libro}.${chapter}`; items = await consultar(ref); alcance = 'capitulo' }
  return { alcance, items, ref }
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

// ── Buscador libre (palabras) ────────────────────────────────────────────
// Todas las palabras a la vez; si no hay resultados, prueba con cualquiera de ellas.
export async function searchLibrary(q) {
  const correr = async texto => {
    const { data, error } = await supabase.rpc('buscar_en_biblioteca', { q: texto, limite: 20 })
    if (error) throw error
    return data ?? []
  }
  let items = await correr(q)
  if (items.length) return { items, modo: 'todas' }
  const palabras = q.match(/[\p{L}\p{N}]{3,}/gu) ?? []
  if (palabras.length >= 2 && !q.includes('"')) {
    items = await correr(palabras.join(' or '))
    if (items.length) return { items, modo: 'alguna' }
  }
  return { items: [], modo: 'todas' }
}

// ── Búsqueda por tema con síntesis por obra (IA) ─────────────────────────
export async function askLibrary(query) {
  const res = await apiFetch(`${API_URL}/api/library-search`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ query }),
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(data.error || 'No se pudo consultar la biblioteca')
  return data
}

// ── Insertar en el sermón ────────────────────────────────────────────────
export function insertLibraryQuote(editor, datos) {
  if (!editor || !datos?.texto?.trim()) return false
  editor.chain().focus().insertContent(citaHtml(datos)).run()
  return true
}

export function insertLibrarySummary(editor, resultado) {
  const html = resumenHtml(resultado)
  if (!editor || !html) return false
  editor.chain().focus().insertContent(html).run()
  return true
}

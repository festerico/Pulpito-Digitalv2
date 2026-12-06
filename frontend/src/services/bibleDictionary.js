import { apiFetch } from './api'
import { supabase } from '../lib/supabase'
import { API_URL } from '../config'

// Fuente: Easton's Bible Dictionary (1897) + Smith's Bible Dictionary (1863),
// ambas en dominio público. Dataset estructurado: neuu-org/bible-dictionary-dataset
// (CC BY 4.0) — ver /public/bible-dictionary/CREDITS.md. La atribución también
// se muestra en la UI (BiblePanel), como exige la licencia del dataset.
//
// Estructura de datos servida desde /public/bible-dictionary/:
//   dict_index.json        { "GEN.4.14": ["aaron","fugitive"], ... }  (~800 KB, se carga una vez)
//   content/{letra}.json   { "aaron": { name, definitions:[{source,text}], refs:[...] } }
//   (se carga por letra, on-demand, la primera vez que se abre un término con esa inicial)

let indexCache = null
const contentCache = {} // { [letra]: { [slug]: entry } }

function letterOf(slug) {
  const c = (slug[0] || '_').toLowerCase()
  return /[a-z]/.test(c) ? c : '_'
}

async function loadIndex() {
  if (indexCache) return indexCache
  const res = await fetch('/bible-dictionary/dict_index.json')
  if (!res.ok) throw new Error('No se pudo cargar el índice del diccionario')
  indexCache = await res.json()
  return indexCache
}

async function loadContentShard(letter) {
  if (contentCache[letter]) return contentCache[letter]
  const res = await fetch(`/bible-dictionary/content/${letter}.json`)
  if (!res.ok) throw new Error(`No se pudo cargar el diccionario (${letter})`)
  contentCache[letter] = await res.json()
  return contentCache[letter]
}

/**
 * Qué versículos de un capítulo tienen término(s) de diccionario asociados —
 * se usa para decidir en qué versículos mostrar el ícono. Si el índice
 * todavía no está cacheado (offline, primera carga), no bloquea la vista:
 * simplemente no se muestra ningún ícono por ahora.
 */
export async function findChapterDictionaryVerses(usfm, chapter) {
  const verses = new Set()
  const prefix = `${usfm}.${chapter}.`
  try {
    const index = await loadIndex()
    for (const key of Object.keys(index)) {
      if (key.startsWith(prefix)) {
        const verse = parseInt(key.slice(prefix.length), 10)
        if (!Number.isNaN(verse)) verses.add(verse)
      }
    }
  } catch {
    // índice no disponible ahora — no rompe el resto de la vista
  }
  return verses
}

/**
 * Términos del diccionario para un versículo puntual, con su contenido
 * en inglés ya resuelto (definiciones de Easton/Smith + referencias
 * cruzadas legibles). Devuelve [] si no hay nada — nunca lanza error
 * por "sin resultados".
 */
export async function findDictionaryMatches(usfm, chapter, verse) {
  const key = `${usfm}.${chapter}.${verse}`
  try {
    const index = await loadIndex()
    const slugs = index[key]
    if (!slugs || slugs.length === 0) return []

    const results = []
    for (const slug of slugs) {
      try {
        const shard = await loadContentShard(letterOf(slug))
        const entry = shard[slug]
        if (entry) results.push({ slug, ...entry })
      } catch {
        // esa letra no cargó ahora (offline) — se sigue con el resto
      }
    }
    return results
  } catch {
    return []
  }
}

export async function getCachedDictionaryTranslation(slug) {
  const { data, error } = await supabase
    .from('bible_dictionary_translations')
    .select('term_es, definition_es')
    .eq('term_slug', slug)
    .maybeSingle()
  if (error || !data) return null
  // Filas cacheadas antes de que existiera la columna term_es quedaron con
  // ese campo en null — no cuentan como traducción válida, se tratan como
  // caché vacío para que se vuelvan a traducir (y se autocorrijan solas).
  if (!data.term_es || !data.term_es.trim()) return null
  return { term: data.term_es, definition: data.definition_es }
}

/**
 * Traduce término + definición(es) al español, usando el caché de Supabase
 * antes de gastar una llamada a Groq. Una vez traducida, queda disponible
 * para siempre para cualquier usuario — igual que las confesiones.
 * `entry` es el objeto devuelto por findDictionaryMatches (name, definitions, slug).
 * Devuelve { term, definition }.
 */
export async function getDictionaryTranslation(entry) {
  const cached = await getCachedDictionaryTranslation(entry.slug)
  if (cached) return cached

  const res = await apiFetch(`${API_URL}/api/translate-dictionary`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      term: entry.name,
      definitions: entry.definitions, // [{source, text}]
    }),
  })
  if (!res.ok) throw new Error('Error traduciendo')
  const { term_es, definition_es } = await res.json()
  const translated = { term: term_es, definition: definition_es }

  supabase
    .from('bible_dictionary_translations')
    .upsert({ term_slug: entry.slug, term_es, definition_es }, { onConflict: 'term_slug' })
    .then(({ error }) => {
      if (error) console.warn('[getDictionaryTranslation] No se pudo cachear:', error.message)
    })

  return translated
}

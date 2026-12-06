import { apiFetch } from './api'
import { supabase } from '../lib/supabase'
import { API_URL } from '../config'

// Un lugar para sumar el próximo documento: agregar la entrada acá y los
// dos archivos correspondientes en /public/confessions/. No hace falta
// tocar nada más del resto del servicio.
// format: 'catechism' = tiene number + question + answer (Heidelberg, Catecismo Mayor)
// format: 'confession' = tiene id + content, sin pregunta (Belga, Dort, Westminster)
const DOCS = [
  { slug: 'heidelberg',        name: 'Catecismo de Heidelberg',         format: 'catechism' },
  { slug: 'belgic',            name: 'Confesión Belga',                 format: 'confession' },
  { slug: 'dort',              name: 'Cánones de Dort',                 format: 'confession' },
  { slug: 'westminster',       name: 'Confesión de Westminster',        format: 'confession' },
  { slug: 'westminster_larger', name: 'Catecismo Mayor de Westminster', format: 'catechism' },
]

/**
 * Reseña histórica breve de cada documento — origen, autoría y contexto,
 * verificada contra fuentes históricas (no un resumen genérico). Se usa en
 * el ícono "i" del selector de documentos, tanto en el listado lateral
 * (desktop/tablet) como en el desplegable del lector completo.
 */
export const DOC_HISTORY = {
  heidelberg: `Escrito en Heidelberg, capital del Palatinado (Alemania), por encargo del elector Federico III, que buscaba unificar la enseñanza reformada en su territorio frente a las tensiones con luteranos y católicos. La tradición atribuye su redacción a Zacarías Ursino y Gaspar Olevianio; la erudición moderna sostiene que Ursino fue el autor principal, con la participación de todo un cuerpo de teólogos de la Universidad de Heidelberg bajo supervisión directa del elector. Aprobado por un sínodo en enero de 1563.

Estructurado en 129 preguntas organizadas en tres partes clásicas — la miseria humana, la liberación en Cristo, y la gratitud —, fue concebido como herramienta de instrucción para la juventud y guía de predicación para los pastores. Adoptado como uno de los Tres Formularios de Unidad de las iglesias reformadas neerlandesas.`,

  belgic: `Redactada en 1561 por Guido de Brès, pastor reformado de origen valón, en el contexto de la severa persecución que sufrían los protestantes en los Países Bajos bajo el dominio de Felipe II de España. Su propósito original fue apologético: demostrar ante las autoridades que los creyentes reformados no eran rebeldes ni herejes, sino ciudadanos que profesaban una fe cristiana ortodoxa fundamentada en las Escrituras. De Brès se apoyó en la Confesión de Fe francesa (impulsada por Calvino) para redactarla, aunque su obra fue una composición independiente, no una simple copia.

Fue revisada en el Sínodo de Amberes (1566) y recibió su forma definitiva en el Sínodo de Dort (1618-1619). De Brès fue ejecutado por su fe el 31 de mayo de 1567. Es el más antiguo de los Tres Formularios de Unidad.`,

  dort: `Producto del Sínodo de Dort, convocado por los Estados Generales de las Provincias Unidas para resolver la controversia arminiana que dividía a las iglesias reformadas neerlandesas y amenazaba con desatar un conflicto civil. Fue un sínodo de carácter internacional: además de 62 delegados neerlandeses, participaron 27 delegados de iglesias reformadas de ocho países (Inglaterra, Alemania, Suiza, entre otros). Sesionó 154 veces entre noviembre de 1618 y mayo de 1619, presidido por Johannes Bogerman.

Su objetivo fue responder punto por punto a los cinco artículos de la Remonstrancia de 1610, presentada por los seguidores de Jacobo Arminio tras su muerte. De esa respuesta surgieron las cinco doctrinas que más tarde se resumieron con el acrónimo TULIP — una mnemotecnia posterior, ajena al texto original del sínodo.`,

  westminster: `Elaborada por la Asamblea de Westminster, convocada en 1643 por el Parlamento inglés ("Parlamento Largo") en plena Guerra Civil inglesa, con el objetivo original de reformar la Iglesia de Inglaterra. Reunió a unos 121 clérigos ingleses junto con comisionados escoceses (sin voto formal, pero con enorme influencia), como parte del pacto político-religioso entre el Parlamento y los covenanters escoceses (la Liga y Pacto Solemne).

Aunque nunca logró imponerse establemente en Inglaterra, se convirtió en el estándar doctrinal del presbiterianismo en Escocia y, desde allí, en el mundo entero. Terminada en 1646, es el documento confesional reformado de tradición anglosajona más influyente.`,

  westminster_larger: `Producida por la misma Asamblea de Westminster que redactó la Confesión (1643-1653), como parte de un paquete confesional-catequético pensado para funcionar en conjunto. A diferencia del Catecismo Menor (pensado para niños y nuevos creyentes), el Catecismo Mayor se diseñó para la instrucción de los ministros y la predicación desde el púlpito — es, de hecho, el texto más extenso de los tres estándares de Westminster, y también el menos conocido hoy.

Se apoya directamente en la Confesión, de la que deriva buena parte de su contenido, y le dedica una extensión especial a la exposición de los Diez Mandamientos, con un desglose pregunta por pregunta de los deberes y pecados asociados a cada uno. Terminado en 1647.`,
}

// Caché en memoria — cada archivo se descarga una sola vez por sesión.
const indexCache   = {}
const contentCache = {}

async function loadIndex(slug) {
  if (indexCache[slug]) return indexCache[slug]
  const res = await fetch(`/confessions/${slug}_index.json`)
  if (!res.ok) throw new Error(`No se pudo cargar el índice de ${slug}`)
  indexCache[slug] = await res.json()
  return indexCache[slug]
}

async function loadContent(slug) {
  if (contentCache[slug]) return contentCache[slug]
  const res = await fetch(`/confessions/${slug}_content.json`)
  if (!res.ok) throw new Error(`No se pudo cargar el contenido de ${slug}`)
  contentCache[slug] = await res.json()
  return contentCache[slug]
}

// Catecismos (Heidelberg, Catecismo Mayor) usan "Number" (pregunta) +
// question/answer. Confesiones (Belga/Dort/Westminster) usan "id" (artículo,
// o capítulo.sección) + content, sin pregunta. Esta función homogeneiza
// ambas formas para que la UI no tenga que saber la diferencia.
function toMatch(doc, item) {
  if (doc.format === 'catechism') {
    const labelPrefix = `P. ${item.number}`
    return {
      doc: doc.slug, docName: doc.name, id: String(item.number),
      label: labelPrefix, labelPrefix, title: null,
      question: item.question, answer: item.answer,
    }
  }
  const labelPrefix = doc.slug === 'belgic' ? `Art. ${item.id}` : `Cap. ${item.chapter}, ${item.section}`
  const title = doc.slug === 'belgic' ? (item.title || null) : null
  const label = title ? `${labelPrefix} — ${title}` : labelPrefix
  return {
    doc: doc.slug, docName: doc.name, id: String(item.id),
    label, labelPrefix, title, question: null, answer: item.content,
  }
}

/**
 * Qué versículos de un capítulo tienen coincidencia en CUALQUIERA de los
 * 4 documentos — se usa para decidir en qué versículos mostrar el ícono.
 * Si algún documento falla en cargar (offline, todavía no cacheado), se
 * ignora ese documento en particular y se sigue con el resto — nunca
 * bloquea la vista por uno solo que falle.
 */
export async function findChapterConfessionVerses(usfm, chapter) {
  const verses = new Set()
  const prefix = `${usfm}.${chapter}.`
  await Promise.all(DOCS.map(async doc => {
    try {
      const index = await loadIndex(doc.slug)
      for (const key of Object.keys(index)) {
        if (key.startsWith(prefix)) {
          const verse = parseInt(key.slice(prefix.length), 10)
          if (!Number.isNaN(verse)) verses.add(verse)
        }
      }
    } catch {
      // Documento no disponible ahora — no rompe el resto.
    }
  }))
  return verses
}

/**
 * Coincidencias de un versículo puntual, juntando los 4 documentos.
 * Devuelve [] si no hay nada — nunca lanza error por "sin resultados".
 */
export async function findConfessionMatches(usfm, chapter, verse) {
  const key = `${usfm}.${chapter}.${verse}`
  const results = []
  for (const doc of DOCS) {
    try {
      const index = await loadIndex(doc.slug)
      const ids = index[key]
      if (!ids || ids.length === 0) continue
      const content = await loadContent(doc.slug)
      for (const id of ids) {
        const item = doc.format === 'catechism'
          ? content.items.find(i => i.number === id)
          : content.items.find(i => i.id === id)
        if (item) results.push(toMatch(doc, item))
      }
    } catch {
      // Este documento no está disponible ahora — se sigue con los demás.
    }
  }
  return results
}

let topicsCache = null

/**
 * Índice temático curado a mano (no generado por IA) — ~20 temas clásicos
 * de teología reformada, cada uno con referencias verificadas contra el
 * contenido real de los 4 documentos. Funciona sin conexión y sin gastar
 * nada, a diferencia de searchConfessionsByTopic (que usa IA para temas
 * en lenguaje libre). Este es el complemento fijo/confiable de aquel.
 */
export async function getTopicIndex() {
  if (topicsCache) return topicsCache
  const res = await fetch('/confessions/topics.json')
  if (!res.ok) throw new Error('No se pudo cargar el índice temático')
  const data = await res.json()
  topicsCache = data.topics
  return topicsCache
}

/**
 * Resuelve las referencias de un tema del índice a su contenido completo,
 * en la misma forma unificada que el resto del servicio.
 */
export async function getConfessionsForTopic(slug) {
  const topics = await getTopicIndex()
  const topic = topics.find(t => t.slug === slug)
  if (!topic) return []

  const results = []
  for (const ref of topic.refs) {
    const doc = DOCS.find(d => d.slug === ref.doc)
    if (!doc) continue
    try {
      const content = await loadContent(doc.slug)
      const item = doc.format === 'catechism'
        ? content.items.find(i => String(i.number) === String(ref.id))
        : content.items.find(i => String(i.id) === String(ref.id))
      if (item) results.push(toMatch(doc, item))
    } catch {
      // Documento no disponible ahora — se sigue con el resto.
    }
  }
  return results
}

/**
 * Busca por tema (lenguaje natural, en español) dentro de los 4 documentos
 * confesionales. Devuelve items ya resueltos con su texto completo — el
 * llamador solo tiene que mostrarlos, ya en la forma unificada de
 * findConfessionMatches (doc, docName, id, label, question, answer).
 *
 * Importante para quien construya la UI con esto: estos resultados son
 * resúmenes históricos y humanos de doctrina, NUNCA deben presentarse con
 * el mismo peso que un versículo bíblico — separar visualmente y aclarar
 * que están subordinados a la Escritura.
 */
export async function searchConfessionsByTopic(query) {
  const res = await apiFetch(`${API_URL}/api/confession-search`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ query }),
  })
  if (!res.ok) throw new Error('Error buscando en confesiones')
  const { matches } = await res.json()
  if (!matches || matches.length === 0) return []

  const results = []
  for (const m of matches) {
    const doc = DOCS.find(d => d.slug === m.doc)
    if (!doc) continue
    try {
      const content = await loadContent(doc.slug)
      const item = doc.format === 'catechism'
        ? content.items.find(i => String(i.number) === String(m.id))
        : content.items.find(i => String(i.id) === String(m.id))
      if (item) results.push(toMatch(doc, item))
    } catch {
      // Documento no disponible ahora — se sigue con el resto.
    }
  }
  return results
}


/**
 * Lista de documentos disponibles (slug + nombre), para armar un selector
 * en la UI sin exponer el resto de la forma interna de DOCS.
 */
export function getDocList() {
  return DOCS.map(d => ({ slug: d.slug, name: d.name }))
}

/**
 * Documento completo, listo para lectura secuencial: todos sus ítems ya
 * normalizados con toMatch (misma forma que usan findConfessionMatches y
 * el resto del servicio — el lector no necesita saber si es catecismo o
 * confesión). Devuelve null si el slug no existe.
 */
export async function getDocumentForReading(slug) {
  const doc = DOCS.find(d => d.slug === slug)
  if (!doc) return null
  const content = await loadContent(slug)
  const items = content.items.map(item => toMatch(doc, item))
  return { doc: { slug: doc.slug, name: doc.name }, items }
}

export async function getCachedTranslation(doc, id) {
  const { data, error } = await supabase
    .from('confession_translations')
    .select('question_es, answer_es, title_es')
    .eq('doc_slug', doc)
    .eq('item_number', String(id))
    .maybeSingle()
  if (error || !data) return null
  // La Confesión Belga es el único documento con título por artículo, y
  // todo artículo de la Belga lo tiene — una fila de la Belga sin title_es
  // es una traducción vieja, de antes de que existiera esa columna. No
  // cuenta como completa: se trata como si no hubiera caché, así el
  // llamador vuelve a pedir la traducción (y de paso corrige la fila).
  if (doc === 'belgic' && !data.title_es) return null
  return { question: data.question_es || '', answer: data.answer_es, title: data.title_es || null }
}

/**
 * Todas las traducciones ya cacheadas de un documento entero, en una sola
 * consulta — se usa para pintar el índice del lector completo (ConfessionReader)
 * sin tener que hacer una consulta por ítem (serían hasta 196 con el
 * Catecismo Mayor). Devuelve un mapa { [item_number]: {question, answer, title} }.
 * Mismo criterio que getCachedTranslation: una fila de la Belga sin
 * title_es se excluye del mapa (no cuenta como traducida) para que el
 * lector le siga mostrando el botón "Traducir" en vez de dejarla en inglés
 * para siempre.
 */
export async function getCachedTranslationsForDoc(doc) {
  const { data, error } = await supabase
    .from('confession_translations')
    .select('item_number, question_es, answer_es, title_es')
    .eq('doc_slug', doc)
  if (error || !data) return {}
  const map = {}
  for (const row of data) {
    if (doc === 'belgic' && !row.title_es) continue
    map[row.item_number] = { question: row.question_es || '', answer: row.answer_es, title: row.title_es || null }
  }
  return map
}

/**
 * Traduce una pregunta/respuesta (o artículo/sección) al español, usando
 * el caché de Supabase antes de gastar una llamada a Groq. Una vez
 * traducida, queda disponible para siempre para cualquier usuario.
 *
 * `title` es opcional — solo la Confesión Belga tiene un título corto por
 * artículo, separado del cuerpo (ej. "The Only God"). Antes ese título
 * nunca pasaba por traducción en ningún lugar de la app; ahora viaja junto
 * al resto y se cachea en la misma fila.
 */
export async function getConfessionTranslation(doc, id, question, answer, title = null) {
  const cached = await getCachedTranslation(doc, id)
  // Autocorrección: si este ítem tiene título en inglés pero la fila
  // cacheada quedó sin title_es (traducida antes de que existiera esa
  // columna), no la tratamos como completa — se retraduce y pisa la fila
  // vieja, en vez de mostrar el título en inglés para siempre.
  const cacheIsComplete = cached && (!title || cached.title)
  if (cacheIsComplete) return cached

  const res = await apiFetch(`${API_URL}/api/translate-confession`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ question: question || '', answer, title: title || '' }),
  })
  if (!res.ok) throw new Error('Error traduciendo')
  const translated = await res.json()

  supabase
    .from('confession_translations')
    .upsert({
      doc_slug: doc,
      item_number: String(id),
      question_es: translated.question || '',
      answer_es: translated.answer,
      title_es: translated.title || null,
    }, { onConflict: 'doc_slug,item_number' })
    .then(({ error }) => {
      if (error) console.warn('[getConfessionTranslation] No se pudo cachear:', error.message)
    })

  return translated
}

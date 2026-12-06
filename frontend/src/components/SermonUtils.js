import { apiFetch } from '../services/api'
// ── Constantes ────────────────────────────────────────────────────────────────
export const MIN_FONT        = 11
export const MAX_FONT        = 28
export const WORDS_PER_MINUTE = 130

// ── Traducciones locales ──────────────────────────────────────────────────────
export const TRANSLATIONS_META = {
  nbla:   { label: 'NBLA',   local: true, file: '/bibles/nbla.json'   },
  ntv:    { label: 'NTV',    local: true, file: '/bibles/ntv.json'    },
  rv1960: { label: 'RV1960', local: true, file: '/bibles/rv1960.json' },
  nvi:    { label: 'NVI',    local: true, file: '/bibles/nvi.json'    },
  lbla:   { label: 'LBLA',   local: true, file: '/bibles/lbla.json'   },
}

// Cache local de biblias — máximo 3 traducciones en memoria
export const localBibleCache = {}
const LOCAL_BIBLE_CACHE_MAX = 3

// ── Mapa USFM → nombre en español ────────────────────────────────────────────
export const USFM_TO_NAME = {
  GEN:'Génesis',EXO:'Éxodo',LEV:'Levítico',NUM:'Números',DEU:'Deuteronomio',
  JOS:'Josué',JDG:'Jueces',RUT:'Rut','1SA':'1 Samuel','2SA':'2 Samuel',
  '1KI':'1 Reyes','2KI':'2 Reyes','1CH':'1 Crónicas','2CH':'2 Crónicas',
  EZR:'Esdras',NEH:'Nehemías',EST:'Ester',JOB:'Job',PSA:'Salmos',
  PRO:'Proverbios',ECC:'Eclesiastés',SNG:'Cantares',ISA:'Isaías',
  JER:'Jeremías',LAM:'Lamentaciones',EZK:'Ezequiel',DAN:'Daniel',
  HOS:'Oseas',JOL:'Joel',AMO:'Amós',OBA:'Abdías',JON:'Jonás',
  MIC:'Miqueas',NAM:'Nahúm',HAB:'Habacuc',ZEP:'Sofonías',HAG:'Hageo',
  ZEC:'Zacarías',MAL:'Malaquías',MAT:'Mateo',MRK:'Marcos',LUK:'Lucas',
  JHN:'Juan',ACT:'Hechos',ROM:'Romanos','1CO':'1 Corintios','2CO':'2 Corintios',
  GAL:'Gálatas',EPH:'Efesios',PHP:'Filipenses',COL:'Colosenses',
  '1TH':'1 Tesalonicenses','2TH':'2 Tesalonicenses',
  '1TI':'1 Timoteo','2TI':'2 Timoteo',TIT:'Tito',PHM:'Filemón',
  HEB:'Hebreos',JAS:'Santiago','1PE':'1 Pedro','2PE':'2 Pedro',
  '1JN':'1 Juan','2JN':'2 Juan','3JN':'3 Juan',JUD:'Judas',REV:'Apocalipsis',
}

// ── Regex de referencia bíblica ───────────────────────────────────────────────
export const VERSE_REF_REGEX = /(?:^|\s)((?:\d\s*)?[a-záéíóúüñA-ZÁÉÍÓÚÜÑ]+\.?\s+\d+:\d+(?:-\d+)?(?:,\s*\d+(?:-\d+)?)*)$/

// ── Alias de libros en minúsculas para búsqueda local ─────────────────────────
export const BOOK_ALIASES = {
  'gén':'GEN','gen':'GEN','génesis':'GEN','genesis':'GEN',
  'éx':'EXO','ex':'EXO','éxodo':'EXO','exodo':'EXO',
  'lev':'LEV','levítico':'LEV','levitico':'LEV',
  'núm':'NUM','num':'NUM','números':'NUM','numeros':'NUM',
  'dt':'DEU','deu':'DEU','deut':'DEU','deuteronomio':'DEU',
  'jos':'JOS','josué':'JOS','josue':'JOS',
  'jue':'JDG','jueces':'JDG',
  'rut':'RUT',
  '1s':'1SA','1sa':'1SA','1sam':'1SA','1 samuel':'1SA',
  '2s':'2SA','2sa':'2SA','2sam':'2SA','2 samuel':'2SA',
  '1r':'1KI','1re':'1KI','1rey':'1KI','1reyes':'1KI','1 reyes':'1KI',
  '2r':'2KI','2re':'2KI','2rey':'2KI','2reyes':'2KI','2 reyes':'2KI',
  '1cr':'1CH','1cro':'1CH','1crónicas':'1CH','1 crónicas':'1CH',
  '2cr':'2CH','2cro':'2CH','2crónicas':'2CH','2 crónicas':'2CH',
  'esd':'EZR','esdras':'EZR',
  'neh':'NEH','nehemías':'NEH','nehemias':'NEH',
  'est':'EST','ester':'EST','job':'JOB',
  'sal':'PSA','salm':'PSA','salmos':'PSA','ps':'PSA','psa':'PSA',
  'pr':'PRO','pro':'PRO','prov':'PRO','proverbios':'PRO',
  'ec':'ECC','ecl':'ECC','eclesiastés':'ECC','eclesiastes':'ECC',
  'cnt':'SNG','can':'SNG','cantares':'SNG',
  'is':'ISA','isa':'ISA','isaías':'ISA','isaias':'ISA',
  'jer':'JER','jeremías':'JER','jeremias':'JER',
  'lm':'LAM','lam':'LAM','lamentaciones':'LAM',
  'ez':'EZK','eze':'EZK','ezequiel':'EZK',
  'dn':'DAN','dan':'DAN','daniel':'DAN',
  'os':'HOS','hos':'HOS','oseas':'HOS',
  'jl':'JOL','joel':'JOL',
  'am':'AMO','amo':'AMO','amós':'AMO','amos':'AMO',
  'ab':'OBA','oba':'OBA','abdías':'OBA','abdias':'OBA',
  'jon':'JON','jonás':'JON','jonas':'JON',
  'mi':'MIC','mic':'MIC','miqueas':'MIC',
  'na':'NAM','nah':'NAM','nahúm':'NAM','nahum':'NAM',
  'hab':'HAB','habacuc':'HAB',
  'sof':'ZEP','sofonías':'ZEP','sofonias':'ZEP',
  'hag':'HAG','hageo':'HAG',
  'zac':'ZEC','zacarías':'ZEC','zacarias':'ZEC',
  'mal':'MAL','malaquías':'MAL','malaquias':'MAL',
  'mt':'MAT','mat':'MAT','mateo':'MAT',
  'mr':'MRK','mc':'MRK','mar':'MRK','marcos':'MRK',
  'lc':'LUK','luk':'LUK','lucas':'LUK',
  'jn':'JHN','jhn':'JHN','juan':'JHN',
  'hch':'ACT','act':'ACT','hechos':'ACT',
  'ro':'ROM','rom':'ROM','romanos':'ROM',
  '1co':'1CO','1cor':'1CO','1 corintios':'1CO',
  '2co':'2CO','2cor':'2CO','2 corintios':'2CO',
  'ga':'GAL','gal':'GAL','gálatas':'GAL','galatas':'GAL',
  'ef':'EPH','efe':'EPH','efesios':'EPH',
  'fil':'PHP','php':'PHP','filipenses':'PHP',
  'col':'COL','colosenses':'COL',
  '1ts':'1TH','1tes':'1TH','1 tesalonicenses':'1TH',
  '2ts':'2TH','2tes':'2TH','2 tesalonicenses':'2TH',
  '1ti':'1TI','1tim':'1TI','1 timoteo':'1TI',
  '2ti':'2TI','2tim':'2TI','2 timoteo':'2TI',
  'tit':'TIT','tito':'TIT',
  'flm':'PHM','filemón':'PHM','filemon':'PHM',
  'heb':'HEB','hebreos':'HEB',
  'stg':'JAS','sant':'JAS','santiago':'JAS',
  '1p':'1PE','1pe':'1PE','1ped':'1PE','1 pedro':'1PE',
  '2p':'2PE','2pe':'2PE','2ped':'2PE','2 pedro':'2PE',
  '1jn':'1JN','1juan':'1JN','1 juan':'1JN',
  '2jn':'2JN','2juan':'2JN','2 juan':'2JN',
  '3jn':'3JN','3juan':'3JN','3 juan':'3JN',
  'jud':'JUD','judas':'JUD',
  'ap':'REV','rev':'REV','apoc':'REV','apocalipsis':'REV',
}

// ── Símbolo por estilo de viñeta (debe coincidir con LIST_MARKER_OPTIONS en
//    SermonIcons.jsx y con el CSS en app.css) ─────────────────────────────────
export const LIST_MARKER_GLYPHS = { dot: '•', dash: '–', arrow: '→', diamond: '◆' }

// ── Funciones puras ───────────────────────────────────────────────────────────
export function countWords(text) {
  const t = text.trim()
  return t ? t.split(/\s+/).length : 0
}

export function extractTextFromNode(node) {
  if (!node) return ''
  if (node.type === 'text') return node.text || ''
  if (node.content) return node.content.map(extractTextFromNode).join('')
  return ''
}

export function extractSlides(doc) {
  if (!doc?.content) return []
  const slides = []
  for (const node of doc.content) {
    const text = extractTextFromNode(node).trim()
    if (!text) continue
    if (node.type === 'heading') {
      slides.push({ isHeading: true, level: node.attrs?.level || 2, text })
    } else if (node.type === 'blockquote') {
      slides.push({ isHeading: false, isVerse: true, text })
    } else if (node.type === 'paragraph') {
      slides.push({ isHeading: false, isVerse: false, text })
    } else if (node.type === 'bulletList' || node.type === 'orderedList') {
      const listGlyph = LIST_MARKER_GLYPHS[node.attrs?.marker] || '•'
      const items = node.content?.map(item => {
        const itemText = extractTextFromNode(item).trim()
        // Cada punto puede tener su propio estilo; si no, hereda el de la lista
        const glyph = LIST_MARKER_GLYPHS[item.attrs?.marker] || listGlyph
        return node.type === 'bulletList' ? `${glyph} ${itemText}` : itemText
      }).filter(Boolean) || []
      if (items.length) {
        slides.push({ isHeading: false, isVerse: false, isList: true, text: items.join('\n') })
      }
    }
  }
  return slides
}

/**
 * Extrae el sermón como texto con estructura marcada tipo markdown
 * (encabezados con #, citas con >), en vez de texto plano sin distinción.
 * Se usa para mandarle el sermón a la IA que genera diapositivas — así
 * puede apoyarse en la estructura que el pastor ya armó a mano (Intro,
 * Punto 1, Punto 2...) en vez de tener que adivinarla desde prosa plana.
 */
export function extractStructuredText(doc) {
  if (!doc?.content) return ''
  const lines = []
  for (const node of doc.content) {
    const text = extractTextFromNode(node).trim()
    if (!text) continue
    if (node.type === 'heading') {
      const level = node.attrs?.level || 2
      lines.push(`${'#'.repeat(Math.min(level, 6))} ${text}`)
    } else if (node.type === 'blockquote') {
      lines.push(`> ${text}`)
    } else if (node.type === 'bulletList' || node.type === 'orderedList') {
      const items = node.content?.map(item => extractTextFromNode(item).trim()).filter(Boolean) || []
      items.forEach(it => lines.push(`- ${it}`))
    } else {
      lines.push(text)
    }
  }
  return lines.join('\n\n')
}

// ── Carga de versículos locales ───────────────────────────────────────────────
export async function getVerseFromLocal(translationKey, rawRef) {
  const match = rawRef.match(/^(.+?)\s+(\d+):(.+)$/)
  if (!match) return null

  const bookKey   = match[1].toLowerCase().trim()
  const chapter   = match[2]
  const versePart = match[3].trim()

  const transl = TRANSLATIONS_META[translationKey]
  if (!transl?.file) return null

  if (!localBibleCache[translationKey]) {
    const keys = Object.keys(localBibleCache)
    if (keys.length >= LOCAL_BIBLE_CACHE_MAX) delete localBibleCache[keys[0]]
    const res = await fetch(transl.file)
    if (!res.ok) return null
    localBibleCache[translationKey] = await res.json()
  }
  const bible = localBibleCache[translationKey]

  const bookEntry = Object.entries(bible).find(([usfm]) => {
    const name = USFM_TO_NAME[usfm] || ''
    return name.toLowerCase() === bookKey ||
           name.toLowerCase().startsWith(bookKey) ||
           usfm.toLowerCase() === bookKey ||
           BOOK_ALIASES[bookKey] === usfm
  })
  if (!bookEntry) return null

  const chapData = bookEntry[1][String(chapter)]
  if (!chapData) return null

  const verseNums = []
  for (const group of versePart.split(',')) {
    const g = group.trim()
    const rangeMatch = g.match(/^(\d+)-(\d+)$/)
    if (rangeMatch) {
      for (let v = parseInt(rangeMatch[1]); v <= parseInt(rangeMatch[2]); v++) {
        verseNums.push(v)
      }
    } else {
      const n = parseInt(g)
      if (!isNaN(n)) verseNums.push(n)
    }
  }

  const parts = []
  for (const v of verseNums) {
    const text = chapData[String(v)]
    if (text) parts.push(`<strong>${v}</strong> ${text.replace(/<[^>]*>/g, '')}`)
  }

  return parts.length > 0 ? parts.join(' ') : null
}

export async function getVerseFromApi(translationKey, rawRef, apiUrl) {
  if (!rawRef.includes(',')) {
    const res = await apiFetch(
      `${apiUrl}/api/verse?ref=${encodeURIComponent(rawRef)}&translation=${encodeURIComponent(translationKey)}`
    )
    if (!res.ok) return null
    const data = await res.json()
    return data.text || null
  }

  const baseMatch = rawRef.match(/^(.+?\s+\d+):(.+)$/)
  if (!baseMatch) return null

  const base      = baseMatch[1]
  const versePart = baseMatch[2]
  const groups    = versePart.split(',').map(s => s.trim())
  const parts     = []

  for (const group of groups) {
    const ref = `${base}:${group}`
    try {
      const res = await apiFetch(
        `${apiUrl}/api/verse?ref=${encodeURIComponent(ref)}&translation=${encodeURIComponent(translationKey)}`
      )
      if (res.ok) {
        const data = await res.json()
        if (data.text) parts.push(data.text.replace(/<[^>]*>/g, ''))
      }
    } catch { /* saltar si falla un grupo */ }
  }

  return parts.length > 0 ? parts.join(' ') : null
}

// ── Plantilla de sermón ───────────────────────────────────────────────────────
export const SERMON_TEMPLATE = {
  type: 'doc',
  content: [
    { type: 'heading', attrs: { level: 1 }, content: [{ type: 'text', text: 'Título del Sermón' }] },
    { type: 'paragraph', content: [{ type: 'text', text: 'Texto base: ' }] },
    { type: 'heading', attrs: { level: 2 }, content: [{ type: 'text', text: '1. Introducción' }] },
    { type: 'paragraph', content: [{ type: 'text', text: 'Contexto, gancho inicial, presentación del texto...' }] },
    { type: 'heading', attrs: { level: 2 }, content: [{ type: 'text', text: '2. Punto Principal I' }] },
    { type: 'paragraph', content: [{ type: 'text', text: 'Desarrollo del primer punto...' }] },
    { type: 'heading', attrs: { level: 2 }, content: [{ type: 'text', text: '3. Punto Principal II' }] },
    { type: 'paragraph', content: [{ type: 'text', text: 'Desarrollo del segundo punto...' }] },
    { type: 'heading', attrs: { level: 2 }, content: [{ type: 'text', text: '4. Punto Principal III' }] },
    { type: 'paragraph', content: [{ type: 'text', text: 'Desarrollo del tercer punto...' }] },
    { type: 'heading', attrs: { level: 2 }, content: [{ type: 'text', text: '5. Conclusión' }] },
    { type: 'paragraph', content: [{ type: 'text', text: 'Síntesis, aplicación final...' }] },
    { type: 'heading', attrs: { level: 2 }, content: [{ type: 'text', text: '6. Llamado / Aplicación' }] },
    { type: 'paragraph', content: [{ type: 'text', text: 'Llamado a la acción, oración de cierre...' }] },
  ]
}

// ── Detectar touch/mobile ─────────────────────────────────────────────────────
export const isTouchDevice = () =>
  'ontouchstart' in window || navigator.maxTouchPoints > 0

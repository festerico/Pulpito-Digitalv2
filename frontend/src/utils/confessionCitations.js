// Verificación de citas confesionales en textos generados por IA.
//
// El modelo cita Westminster, Heidelberg, Dort, etc. de memoria y puede inventar
// capítulos o preguntas que no existen. Este módulo detecta esas citas y las
// contrasta con los JSON locales (/public/confessions): confirma que la referencia
// EXISTE y muestra el texto real para que el lector compare. No puede juzgar si el
// pasaje respalda lo que el análisis afirma: eso sigue siendo criterio del lector.

export const DOC_LABEL = {
  westminster: 'Confesión de Westminster',
  westminster_larger: 'Catecismo Mayor de Westminster',
  westminster_shorter: 'Catecismo Menor de Westminster',
  heidelberg: 'Catecismo de Heidelberg',
  belgic: 'Confesión Belga',
  dort: 'Cánones de Dort',
}

const GAP = String.raw`[\s,;:.()\u2013\u2014-]{0,4}`
const QUESTION = String.raw`(?:pregunta|preg\.?|P\.?|Q\.?)\s*(\d{1,3})(?!\d)`
const ARTICLE = String.raw`(?:art[ií]culo|art\.?)\s*(\d{1,2})(?!\d)`
const CAP = String.raw`(?:cap(?:[ií]tulo|\.)?\s*)?`

// Más específicos primero. kind define cómo se interpreta el localizador.
const DOCS = [
  {
    slug: 'westminster_larger',
    kind: 'question',
    alias: String.raw`Catecismo\s+Mayor(?:\s+de\s+Westminster)?|CMW|WLC`,
    loc: QUESTION,
  },
  {
    slug: 'westminster_shorter',
    kind: 'unavailable',
    alias: String.raw`Catecismo\s+Menor(?:\s+de\s+Westminster)?|WSC`,
    loc: QUESTION,
  },
  {
    slug: 'westminster',
    kind: 'wcf',
    alias: String.raw`Confesi[oó]n(?:\s+de\s+Fe)?\s+de\s+Westminster|CFW|WCF`,
    loc: String.raw`${CAP}(\d{1,2})(?!\d)(?:\s*[.,]\s*(?:sec(?:ci[oó]n|\.)?\s*|§\s*|art(?:[ií]culo|\.)?\s*|p[aá]rr(?:afo|\.)?\s*)?(\d{1,2})(?!\d))?`,
  },
  {
    slug: 'heidelberg',
    kind: 'heidelberg',
    alias: String.raw`Catecismo\s+de\s+Heidelberg|Heidelberg`,
    loc: String.raw`(?:${QUESTION}|domingo\s*(\d{1,2})(?!\d))`,
  },
  { slug: 'belgic', kind: 'article', alias: String.raw`Confesi[oó]n\s+Belga|Belgic`, loc: ARTICLE },
  {
    slug: 'dort',
    kind: 'dort',
    alias: String.raw`C[aá]nones\s+de\s+Dort|Dort`,
    loc: String.raw`(?:cap(?:[ií]tulo|\.)?|punto(?:\s+principal)?|CD)?\s*(\d)\s*[.,]\s*(?:art[ií]culo\s*|art\.?\s*)?(\d{1,2})(?!\d)`,
  },
]

const REGEXES = DOCS.map((d) => ({ ...d, re: new RegExp(`(?:${d.alias})${GAP}${d.loc}`, 'gi') }))

/** @returns {Array<{slug, label, kind, ref, display, raw, index, chapter?, section?, number?, article?, lordsDay?}>} */
export function extractCitations(text) {
  const found = []
  const seen = new Set()
  for (const d of REGEXES) {
    d.re.lastIndex = 0
    for (const m of String(text || '').matchAll(d.re)) {
      const c = { slug: d.slug, label: DOC_LABEL[d.slug], kind: d.kind, raw: m[0].trim(), index: m.index }
      if (d.kind === 'question' || d.kind === 'unavailable') {
        c.number = +m[1]
        c.ref = String(c.number)
        c.display = `${c.label}, P. ${c.number}`
      } else if (d.kind === 'heidelberg') {
        if (m[1]) {
          c.number = +m[1]
          c.ref = String(c.number)
          c.display = `${c.label}, P. ${c.number}`
        } else {
          c.lordsDay = +m[2]
          c.ref = `LD${c.lordsDay}`
          c.display = `${c.label}, Domingo ${c.lordsDay}`
        }
      } else if (d.kind === 'wcf') {
        c.chapter = +m[1]
        c.section = m[2] ? +m[2] : null
        c.ref = c.section ? `${c.chapter}.${c.section}` : `cap${c.chapter}`
        c.display = c.section ? `${c.label} ${c.chapter}.${c.section}` : `${c.label}, cap. ${c.chapter}`
      } else if (d.kind === 'article') {
        c.article = +m[1]
        c.ref = String(c.article)
        c.display = `${c.label}, art. ${c.article}`
      } else if (d.kind === 'dort') {
        c.chapter = +m[1]
        c.article = +m[2]
        c.ref = `${c.chapter}.A${c.article}`
        c.display = `${c.label} ${c.chapter}.${c.article}`
      }
      const key = `${c.slug}|${c.ref}`
      if (seen.has(key)) continue
      seen.add(key)
      found.push(c)
    }
  }
  return found.sort((a, b) => a.index - b.index)
}

const clip = (s, n = 190) => {
  const t = String(s || '')
    .replace(/\s+/g, ' ')
    .trim()
  return t.length > n ? t.slice(0, n - 1) + '…' : t
}

/**
 * @param items  contenido del documento (items de /confessions/<slug>_content.json) o null
 * @returns {{status: 'ok'|'missing'|'unverifiable', note?: string, excerpt?: string}} + la cita
 */
export function checkCitation(c, items) {
  if (c.kind === 'unavailable')
    return { ...c, status: 'unverifiable', note: 'Documento no incluido en la app: verificalo en otra fuente.' }
  if (c.lordsDay)
    return {
      ...c,
      status: 'unverifiable',
      note: 'Cita por Domingo: la app indexa por pregunta, no se puede contrastar.',
    }
  if (!Array.isArray(items)) return { ...c, status: 'unverifiable', note: 'No se pudieron cargar los datos locales.' }

  if (c.kind === 'question' || c.kind === 'heidelberg') {
    const it = items.find((i) => i.number === c.number)
    if (it) return { ...c, status: 'ok', excerpt: clip(`${it.question} — ${it.answer}`) }
    return { ...c, status: 'missing', note: `No existe esa pregunta: el documento tiene ${items.length}.` }
  }
  if (c.kind === 'article') {
    const it = items.find((i) => i.id === String(c.article))
    if (it) return { ...c, status: 'ok', excerpt: clip(`${it.title}. ${it.content}`) }
    return { ...c, status: 'missing', note: `No existe ese artículo: la Confesión Belga tiene ${items.length}.` }
  }
  if (c.kind === 'wcf') {
    const inChapter = items.filter((i) => i.chapter === String(c.chapter))
    if (!inChapter.length) {
      const caps = new Set(items.map((i) => i.chapter)).size
      return { ...c, status: 'missing', note: `No existe ese capítulo: la Confesión tiene ${caps}.` }
    }
    if (c.section == null)
      return {
        ...c,
        status: 'ok',
        excerpt: `Cap. ${c.chapter}: ${inChapter[0].chapterTitle} (${inChapter.length} secciones)`,
      }
    const it = inChapter.find((i) => i.id === `${c.chapter}.${c.section}`)
    if (it) return { ...c, status: 'ok', excerpt: clip(it.content) }
    return {
      ...c,
      status: 'missing',
      note: `El capítulo ${c.chapter} (${inChapter[0].chapterTitle}) tiene ${inChapter.length} ${inChapter.length === 1 ? 'sección' : 'secciones'}, no ${c.section}.`,
    }
  }
  if (c.kind === 'dort') {
    const it = items.find((i) => i.id === c.ref)
    if (it) return { ...c, status: 'ok', excerpt: clip(it.content) }
    return {
      ...c,
      status: 'missing',
      note: `No existe el artículo ${c.article} en el capítulo ${c.chapter} de los Cánones.`,
    }
  }
  return { ...c, status: 'unverifiable' }
}

const cache = new Map()
export async function loadDocItems(slug) {
  if (!cache.has(slug)) {
    cache.set(
      slug,
      fetch(`/confessions/${slug}_content.json`)
        .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
        .then((j) => j.items)
        .catch((e) => {
          cache.delete(slug)
          throw e
        }),
    )
  }
  return cache.get(slug)
}

export async function verifyCitations(text, load = loadDocItems) {
  const cites = extractCitations(text)
  const slugs = [...new Set(cites.filter((c) => c.kind !== 'unavailable' && !c.lordsDay).map((c) => c.slug))]
  const docs = {}
  await Promise.all(
    slugs.map(async (s) => {
      try {
        docs[s] = await load(s)
      } catch {
        docs[s] = null
      }
    }),
  )
  return cites.map((c) => checkCitation(c, docs[c.slug]))
}

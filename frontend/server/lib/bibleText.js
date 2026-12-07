// Texto bíblico para el servidor: sirve para que la trivia genere preguntas
// A PARTIR DEL TEXTO (y no de la memoria del modelo) y para comprobar
// mecánicamente que cada respuesta está respaldada por el pasaje.
//
// Usa la misma traducción que muestra la ventana de la trivia
// (TRIVIA_TRANSLATION en TriviaLauncherPanel.jsx): lo que el jugador lee al
// responder es exactamente el texto con el que se generó la pregunta.

import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

export const TRIVIA_BIBLE = 'nbla'

export const BOOK_NAMES = {
  GEN: 'Génesis', EXO: 'Éxodo', LEV: 'Levítico', NUM: 'Números', DEU: 'Deuteronomio',
  JOS: 'Josué', JDG: 'Jueces', RUT: 'Rut', '1SA': '1 Samuel', '2SA': '2 Samuel',
  '1KI': '1 Reyes', '2KI': '2 Reyes', '1CH': '1 Crónicas', '2CH': '2 Crónicas',
  EZR: 'Esdras', NEH: 'Nehemías', EST: 'Ester', JOB: 'Job', PSA: 'Salmos',
  PRO: 'Proverbios', ECC: 'Eclesiastés', SNG: 'Cantares', ISA: 'Isaías',
  JER: 'Jeremías', LAM: 'Lamentaciones', EZK: 'Ezequiel', DAN: 'Daniel',
  HOS: 'Oseas', JOL: 'Joel', AMO: 'Amós', OBA: 'Abdías', JON: 'Jonás',
  MIC: 'Miqueas', NAM: 'Nahúm', HAB: 'Habacuc', ZEP: 'Sofonías', HAG: 'Hageo',
  ZEC: 'Zacarías', MAL: 'Malaquías', MAT: 'Mateo', MRK: 'Marcos', LUK: 'Lucas',
  JHN: 'Juan', ACT: 'Hechos', ROM: 'Romanos', '1CO': '1 Corintios',
  '2CO': '2 Corintios', GAL: 'Gálatas', EPH: 'Efesios', PHP: 'Filipenses',
  COL: 'Colosenses', '1TH': '1 Tesalonicenses', '2TH': '2 Tesalonicenses',
  '1TI': '1 Timoteo', '2TI': '2 Timoteo', TIT: 'Tito', PHM: 'Filemón',
  HEB: 'Hebreos', JAS: 'Santiago', '1PE': '1 Pedro', '2PE': '2 Pedro',
  '1JN': '1 Juan', '2JN': '2 Juan', '3JN': '3 Juan', JUD: 'Judas', REV: 'Apocalipsis',
}
export const BOOK_ORDER = Object.keys(BOOK_NAMES)

const range = (from, to) => BOOK_ORDER.slice(BOOK_ORDER.indexOf(from), BOOK_ORDER.indexOf(to) + 1)
const GOSPELS = ['MAT', 'MRK', 'LUK', 'JHN']
const NARRATIVE = [...range('GEN', 'EST'), ...range('MAT', 'ACT')]

/** Minúsculas, sin tildes ni puntuación, espacios colapsados. */
export function normalize(s) {
  return String(s ?? '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
}

// ── Carga de la Biblia ───────────────────────────────────────────────────────
let biblePromise = null
export function __setBibleForTests(bible) {
  biblePromise = bible ? Promise.resolve(bible) : null
}

async function readFromDisk() {
  const file = `${TRIVIA_BIBLE}.json`
  const candidates = [
    fileURLToPath(new URL(`../../public/bibles/${file}`, import.meta.url)),
    path.join(process.cwd(), 'public', 'bibles', file),
    path.join(process.cwd(), 'frontend', 'public', 'bibles', file),
  ]
  let lastErr
  for (const p of candidates) {
    try {
      return JSON.parse(await readFile(p, 'utf8'))
    } catch (e) {
      lastErr = e
    }
  }
  throw lastErr
}

// Respaldo: pedir el JSON estático al propio sitio (por si el archivo no viajó con la función).
async function readFromOrigin(req) {
  const host = req?.headers?.host
  if (!host) throw new Error('No se pudo cargar la Biblia (sin archivo ni host)')
  const proto = req.headers['x-forwarded-proto'] || 'https'
  const res = await fetch(`${proto}://${host}/bibles/${TRIVIA_BIBLE}.json`)
  if (!res.ok) throw new Error(`No se pudo cargar la Biblia (${res.status})`)
  return res.json()
}

export function loadBible(req) {
  if (!biblePromise) {
    biblePromise = (async () => {
      try {
        return await readFromDisk()
      } catch {
        return await readFromOrigin(req)
      }
    })()
    biblePromise.catch(() => { biblePromise = null }) // reintentar en el próximo pedido
  }
  return biblePromise
}

// ── Pasajes ──────────────────────────────────────────────────────────────────
export function buildPassage(bible, book, chapter, from, to) {
  const chap = bible?.[book]?.[String(chapter)]
  if (!chap) return null
  const verses = Object.keys(chap)
    .map(Number)
    .filter(n => n >= from && n <= to)
    .sort((a, b) => a - b)
    .map(n => ({ n, text: String(chap[n]).replace(/\s+/g, ' ').trim() }))
  if (!verses.length) return null
  return { book, chapter: Number(chapter), verses, from: verses[0].n, to: verses[verses.length - 1].n }
}

export function refLabel(book, chapter, from, to) {
  return `${BOOK_NAMES[book]} ${chapter}:${from}${to > from ? `-${to}` : ''}`
}

export function passageText(p, { from = p.from, to = p.to } = {}) {
  return p.verses
    .filter(v => v.n >= from && v.n <= to)
    .map(v => `(${v.n}) ${v.text}`)
    .join('\n')
}

function shuffle(arr, rng = Math.random) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    ;[arr[i], arr[j]] = [arr[j], arr[i]]
  }
  return arr
}

/**
 * Elige `n` pasajes al azar (de capítulos distintos mientras alcancen) dentro
 * de los libros dados. `exclude` ("LIBRO:cap") se actualiza con lo elegido.
 */
export function pickPassages(bible, books, n, { len = 6, exclude = new Set(), rng = Math.random } = {}) {
  const chapters = []
  for (const b of books) {
    for (const [c, verses] of Object.entries(bible[b] || {})) {
      chapters.push({ b, c, count: Object.keys(verses).length })
    }
  }
  const free = x => !exclude.has(`${x.b}:${x.c}`)
  let pool = chapters.filter(x => x.count >= 5 && free(x))
  if (pool.length < n) pool = chapters.filter(free)
  if (!pool.length) pool = chapters
  shuffle(pool, rng)

  const out = []
  for (let i = 0; i < n && pool.length; i++) {
    const ch = pool[i % pool.length]
    const nums = Object.keys(bible[ch.b][ch.c]).map(Number).sort((a, b) => a - b)
    const L = Math.min(len, nums.length)
    const start = Math.floor(rng() * (nums.length - L + 1))
    const p = buildPassage(bible, ch.b, ch.c, nums[start], nums[start + L - 1])
    if (p) out.push(p)
    exclude.add(`${ch.b}:${ch.c}`)
  }
  return out
}

/** Libros (códigos USFM) a los que corresponde un tema; null si no se reconoce. */
export function resolveBooks(tema) {
  const t = normalize(tema)
  if (!t || t.includes('aleatorio')) return BOOK_ORDER
  if (t.includes('cuatro evangelios') || (t.includes('jesus') && (t.includes('vida') || t.includes('milagros')))) return GOSPELS
  if (t.includes('pablo') && (t.includes('cartas') || t.includes('epistolas'))) return range('ROM', 'PHM')
  if (t.includes('profetas')) return range('ISA', 'MAL')
  if (t.includes('milagros') || t.includes('personajes')) return NARRATIVE

  // Nombre(s) de libro dentro del texto; los más largos primero ("1 juan" antes que "juan").
  const names = BOOK_ORDER.map(code => ({ code, name: normalize(BOOK_NAMES[code]) })).sort((a, b) => b.name.length - a.name.length)
  let rest = ` ${t} `
  const found = []
  for (const { code, name } of names) {
    const needle = ` ${name} `
    if (rest.includes(needle)) {
      found.push(code)
      rest = rest.split(needle).join(' ')
    }
  }
  return found.length ? BOOK_ORDER.filter(c => found.includes(c)) : null
}

// ── Verificación mecánica ────────────────────────────────────────────────────

/**
 * ¿La cita aparece TEXTUALMENTE en el pasaje? (ignora tildes, mayúsculas y
 * puntuación). Devuelve los versículos donde está, o null.
 */
export function locateQuote(passage, cita) {
  const q = normalize(String(cita || '').replace(/\(\d+\)/g, ' '))
  if (!q) return null
  const norm = passage.verses.map(v => normalize(v.text))
  if (q.split(' ').length < 4 && !norm.includes(q)) return null // citas muy cortas no prueban nada

  let joined = ' '
  const spans = []
  norm.forEach(t => {
    spans.push([joined.length, joined.length + t.length])
    joined += `${t} `
  })
  const at = joined.indexOf(` ${q} `)
  if (at < 0) return null
  const verseAt = pos => spans.findIndex(([s, e]) => pos >= s && pos < e)
  const a = verseAt(at + 1)
  const b = verseAt(at + q.length)
  if (a < 0 || b < 0) return null
  return { from: passage.verses[a].n, to: passage.verses[b].n }
}

/** Modo "versículo incompleto": con la respuesta puesta en el hueco, el texto debe existir en el pasaje. */
export function blankMatchesPassage(passage, pregunta, respuesta) {
  const parts = String(pregunta).split('___')
  if (parts.length !== 2) return false
  const words = s => normalize(s).split(' ').filter(Boolean)
  const left = words(parts[0])
  const right = words(parts[1].split(/[\n(]/)[0])
  const ans = words(respuesta)
  if (!ans.length) return false
  const joined = ` ${passage.verses.map(v => normalize(v.text)).join(' ')} `
  const tries = [
    [left.slice(-4), right.slice(0, 4)],
    [[], right.slice(0, 4)],
    [left.slice(-4), []],
  ]
  return tries.some(([l, r]) => l.length + r.length >= 3 && joined.includes(` ${[...l, ...ans, ...r].join(' ')} `))
}

/** Mezcla las opciones y ajusta el índice de la correcta (los modelos favorecen A/B). */
export function shuffleOptions(q, rng = Math.random) {
  const order = shuffle([0, 1, 2, 3], rng)
  return { ...q, opciones: order.map(i => q.opciones[i]), correcta: order.indexOf(q.correcta) }
}

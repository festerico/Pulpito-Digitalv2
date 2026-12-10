import { BOOKS } from '../data/books'
import { buscarReferencias } from '../../server/lib/referencias.js'

// Funciones puras de la biblioteca personal (sin red ni DOM, fáciles de probar).

export const escapeHtml = s =>
  String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

const conSaltos = s => escapeHtml(s).trim().replace(/\n+/g, '<br/>')

/** Cita textual con atribución, lista para insertar en el editor. */
export function citaHtml({ texto, autor, titulo, pagina }) {
  const fuente = [autor, titulo].filter(Boolean).join(', ')
  return `<blockquote>“${conSaltos(texto)}”<br/><strong>— ${escapeHtml(fuente)}, p. ${escapeHtml(pagina)}</strong></blockquote>`
}

/** Síntesis por obra (generada por IA), rotulada como tal para no confundirla con una cita. */
export function resumenHtml({ tema, obras = [], diferencias }) {
  const partes = [`<strong>Mi biblioteca — ${escapeHtml(tema)}</strong> <em>(síntesis generada por IA; verificá en las fuentes)</em>`]
  for (const o of obras) {
    if (!o.sintesis) continue
    const paginas = [...new Set(o.fragmentos.map(f => f.pagina))].join(', ')
    const fuente = [o.autor, o.titulo].filter(Boolean).join(', ')
    partes.push(`<strong>${escapeHtml(fuente)}</strong> (p. ${escapeHtml(paginas)}): ${escapeHtml(o.sintesis)}`)
  }
  if (diferencias) partes.push(`<strong>Diferencias:</strong> ${escapeHtml(diferencias)}`)
  return partes.length > 1 ? `<blockquote>${partes.join('<br/>')}</blockquote>` : ''
}

/**
 * Códigos 'libro.cap.vers' → pasajes legibles y navegables, uniendo versículos seguidos.
 * ['45.3.24','45.3.25','45.4.5'] → Romanos 3:24–25, Romanos 4:5
 */
export function agruparRefs(codes = []) {
  const porCapitulo = new Map()
  for (const c of new Set(codes)) {
    const [n, cap, v] = String(c).split('.').map(Number)
    if (!n || !cap || !v) continue
    const k = `${n}.${cap}`
    if (!porCapitulo.has(k)) porCapitulo.set(k, [])
    porCapitulo.get(k).push(v)
  }
  const out = []
  for (const [k, versos] of porCapitulo) {
    const [n, cap] = k.split('.').map(Number)
    const libro = BOOKS.find(b => b.n === n)
    if (!libro) continue
    versos.sort((a, b) => a - b)
    for (let i = 0; i < versos.length;) {
      let j = i
      while (j + 1 < versos.length && versos[j + 1] === versos[j] + 1) j++
      out.push({
        usfm: libro.usfm, chapter: cap, verse: versos[i],
        label: `${libro.name} ${cap}:${versos[i]}${j > i ? '–' + versos[j] : ''}`,
      })
      i = j + 1
    }
  }
  return out
}

/** Separa el texto resaltado por la base («así») en partes para renderizar. */
export function partirResaltado(texto = '') {
  return String(texto).split(/(«[^»]*»)/g).filter(Boolean)
    .map(p => p.startsWith('«') ? { marca: true, texto: p.slice(1, -1) } : { marca: false, texto: p })
}

const FIN_ORACION = /[.!?]["”»)]*(?=\s|$)/g
const INICIO_ORACION = /[.!?]["”»)]*\s+/g

/**
 * Recorta el texto alrededor de la primera cita de `objetivo` ('43.1.4' versículo o '43.1' capítulo),
 * empezando en el comienzo de una oración y terminando en el final de otra cuando se puede.
 * Si la cita no se ubica, devuelve el comienzo del texto (comportamiento anterior).
 * → { texto, marca: [desde, hasta] | null, antes, despues }
 */
export function fragmentoAlrededor(texto, objetivo, radio = 240) {
  const t = String(texto ?? '')
  const m = objetivo ? buscarReferencias(t).find(x => x.codes.includes(objetivo)) : null
  if (!m) {
    const corto = t.length > radio * 2
    return { texto: corto ? t.slice(0, radio * 2).trimEnd() : t, marca: null, antes: false, despues: corto }
  }
  let ini = Math.max(0, m.inicio - radio)
  let fin = Math.min(t.length, m.fin + radio)

  if (ini > 0) {                                   // primera oración completa dentro de la ventana
    INICIO_ORACION.lastIndex = 0
    const previo = t.slice(ini, m.inicio)
    const b = INICIO_ORACION.exec(previo)
    if (b) ini += b.index + b[0].length
    else { const sp = t.indexOf(' ', ini); if (sp >= 0 && sp < m.inicio) ini = sp + 1 }
  }
  if (fin < t.length) {                            // última oración completa dentro de la ventana
    const posterior = t.slice(m.fin, fin)
    let ultimo = null
    FIN_ORACION.lastIndex = 0
    for (let x; (x = FIN_ORACION.exec(posterior));) ultimo = x
    if (ultimo) fin = m.fin + ultimo.index + ultimo[0].length
    else { const sp = t.lastIndexOf(' ', fin); if (sp > m.fin) fin = sp }
  }

  const bruto = t.slice(ini, fin)
  const margen = bruto.length - bruto.trimStart().length
  return {
    texto: bruto.trim(),
    marca: [m.inicio - ini - margen, m.fin - ini - margen],
    antes: ini > 0,
    despues: fin < t.length,
  }
}

/** Posiciones [desde, hasta] de todas las citas de `objetivo` en el texto. */
export function rangosDeReferencia(texto, objetivo) {
  if (!objetivo || !texto) return []
  return buscarReferencias(texto).filter(x => x.codes.includes(objetivo)).map(x => [x.inicio, x.fin])
}

/** Parte un párrafo (que empieza en `desde` dentro del texto completo) en tramos marcados / no marcados. */
export function segmentarParrafo(parrafo, desde, rangos) {
  const hasta = desde + parrafo.length
  const out = []
  let cursor = 0
  for (const [a, b] of rangos) {
    if (b <= desde || a >= hasta) continue
    const i = Math.max(a, desde) - desde
    const j = Math.min(b, hasta) - desde
    if (i > cursor) out.push({ texto: parrafo.slice(cursor, i), marca: false })
    out.push({ texto: parrafo.slice(i, j), marca: true })
    cursor = j
  }
  if (cursor < parrafo.length) out.push({ texto: parrafo.slice(cursor), marca: false })
  return out.length ? out : [{ texto: parrafo, marca: false }]
}

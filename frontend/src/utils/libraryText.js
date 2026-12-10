import { BOOKS } from '../data/books'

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

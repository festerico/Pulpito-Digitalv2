// Ingesta de la biblioteca personal: PDFs → fragmentos por página → Supabase.
//
// Uso (desde frontend/):
//   npm run biblioteca -- "C:/Libros"            sube todos los PDF de la carpeta (y subcarpetas)
//   npm run biblioteca -- "C:/Libros/x.pdf"      sube un solo PDF
//   npm run biblioteca -- "C:/Libros" --prueba   no sube nada: muestra qué detectaría
//
// Nombre de archivo recomendado: "Autor - Título.pdf" (si no, usa los metadatos del PDF).
// Un PDF ya subido (mismo contenido) se saltea solo.
// Variables en frontend/.env.biblioteca (NO se sube al repo):
//   SUPABASE_URL=...  SUPABASE_SECRET_KEY=...  BIBLIOTECA_OWNER_ID=...

import { readFile, readdir, stat } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import { basename, extname, join } from 'node:path'
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs'
import { createClient } from '@supabase/supabase-js'
import { extraerReferencias } from './referencias.mjs'

const args = process.argv.slice(2)
const PRUEBA = args.includes('--prueba')
const ruta = args.find(a => !a.startsWith('--'))
if (!ruta) { console.error('Indicá una carpeta o un PDF.'); process.exit(1) }

const { SUPABASE_URL, SUPABASE_SECRET_KEY, BIBLIOTECA_OWNER_ID: OWNER } = process.env
if (!PRUEBA && (!SUPABASE_URL || !SUPABASE_SECRET_KEY || !OWNER)) {
  console.error('Faltan SUPABASE_URL, SUPABASE_SECRET_KEY o BIBLIOTECA_OWNER_ID en .env.biblioteca')
  process.exit(1)
}
const db = PRUEBA ? null : createClient(SUPABASE_URL, SUPABASE_SECRET_KEY, { auth: { persistSession: false } })

const MAX_FRAG = 3000      // caracteres; páginas más largas se parten en dos o más
const MIN_FRAG = 40        // páginas con menos texto se descartan (en blanco, solo número)
const LOTE = 300

async function listarPdfs(p) {
  const s = await stat(p)
  if (s.isFile()) return extname(p).toLowerCase() === '.pdf' ? [p] : []
  const out = []
  for (const e of await readdir(p, { withFileTypes: true })) {
    const q = join(p, e.name)
    if (e.isDirectory()) out.push(...await listarPdfs(q))
    else if (extname(e.name).toLowerCase() === '.pdf') out.push(q)
  }
  return out
}

function limpiar(t) {
  return t.normalize('NFC')
    .replace(/(\p{Ll})-\n(\p{Ll})/gu, '$1$2')   // palabras cortadas con guion al final de línea
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .replace(/([^\n])\n(?!\n)/g, '$1 ')          // une renglones; conserva párrafos
    .replace(/[ \t]{2,}/g, ' ')
    .trim()
}

function partir(texto) {
  if (texto.length <= MAX_FRAG) return [texto]
  const partes = []
  let resto = texto
  while (resto.length > MAX_FRAG) {
    const mitad = Math.min(MAX_FRAG, Math.ceil(resto.length / Math.ceil(resto.length / MAX_FRAG)))
    let corte = resto.lastIndexOf('\n\n', mitad + 300)
    if (corte < mitad * 0.6) corte = resto.lastIndexOf('. ', mitad + 200) + 1
    if (corte < mitad * 0.6) corte = mitad
    partes.push(resto.slice(0, corte).trim())
    resto = resto.slice(corte).trim()
  }
  if (resto) partes.push(resto)
  return partes
}

// Marcadores (índice lateral) del PDF → lista ordenada [{pagina, ruta}] para saber en qué capítulo/sección cae cada página
async function leerSecciones(pdf) {
  const out = []
  async function paginaDe(dest) {
    try {
      const d = typeof dest === 'string' ? await pdf.getDestination(dest) : dest
      if (!Array.isArray(d)) return null
      return typeof d[0] === 'object' ? (await pdf.getPageIndex(d[0])) + 1 : (+d[0] + 1)
    } catch { return null }
  }
  async function recorrer(items, ruta) {
    for (const it of items ?? []) {
      const titulo = (it.title ?? '').replace(/\s+/g, ' ').trim()
      const r = titulo ? [...ruta, titulo] : ruta
      const pagina = titulo ? await paginaDe(it.dest) : null
      if (pagina) out.push({ pagina, ruta: r })
      await recorrer(it.items, r)
    }
  }
  try { await recorrer(await pdf.getOutline(), []) } catch { /* sin marcadores */ }
  return out
}
const seccionDe = (secciones, n) => {
  let hallada = null
  for (const s of secciones) if (s.pagina <= n) hallada = s; else if (s.pagina > n && s.pagina > (hallada?.pagina ?? 0) + 5000) break
  return hallada ? hallada.ruta.slice(-2).join(' › ').slice(0, 200) : null
}

function tituloYAutor(archivo, info) {
  const nombre = basename(archivo, extname(archivo)).replace(/_/g, ' ').trim()
  const m = nombre.match(/^(.+?)\s+-\s+(.+)$/)
  if (m) return { autor: m[1].trim(), titulo: m[2].trim() }
  return { titulo: info?.Title?.trim() || nombre, autor: info?.Author?.trim() || null }
}

async function procesar(archivo) {
  const buf = await readFile(archivo)
  const hash = createHash('sha256').update(buf).digest('hex')

  if (!PRUEBA) {
    const { data: ya } = await db.from('biblioteca_fuentes').select('id')
      .eq('owner', OWNER).eq('hash', hash).maybeSingle()
    if (ya) return { estado: 'ya estaba' }
  }

  const pdf = await getDocument({ data: new Uint8Array(buf), isEvalSupported: false, useSystemFonts: true, verbosity: 0 }).promise
  const meta = await pdf.getMetadata().catch(() => null)
  const { titulo, autor } = tituloYAutor(archivo, meta?.info)

  const secciones = await leerSecciones(pdf)
  const fragmentos = []
  let sinTexto = 0
  for (let n = 1; n <= pdf.numPages; n++) {
    const page = await pdf.getPage(n)
    const tc = await page.getTextContent()
    const crudo = tc.items.map(i => (i.str ?? '') + (i.hasEOL ? '\n' : '')).join('')
    const texto = limpiar(crudo)
    page.cleanup()
    if (texto.length < MIN_FRAG) { sinTexto++; continue }
    const seccion = seccionDe(secciones, n)
    partir(texto).forEach((t, i) => fragmentos.push({ pagina: n, parte: i + 1, seccion, texto: t, refs: extraerReferencias(t) }))
  }
  const paginas = pdf.numPages
  await pdf.destroy()

  if (sinTexto > paginas * 0.5)
    return { estado: 'ESCANEADO (sin texto en la mayoría de las páginas): se omite', titulo }

  const conRefs = fragmentos.filter(f => f.refs.length).length
  const conSeccion = fragmentos.filter(f => f.seccion).length
  const resumen = { titulo, autor, paginas, fragmentos: fragmentos.length, conRefs, conSeccion, sinTexto }
  if (PRUEBA) {
    const ej = fragmentos.find(f => f.refs.length)
    return { estado: 'prueba', ...resumen, ejemplo: ej ? `p.${ej.pagina} [${ej.seccion ?? 'sin sección'}]: ${ej.refs.slice(0, 6).join(', ')}` : '—' }
  }

  const { data: fuente, error: e1 } = await db.from('biblioteca_fuentes')
    .insert({ owner: OWNER, titulo, autor, archivo: basename(archivo), hash, paginas })
    .select('id').single()
  if (e1) throw new Error(e1.message)

  try {
    for (let i = 0; i < fragmentos.length; i += LOTE) {
      const filas = fragmentos.slice(i, i + LOTE).map(f => ({ ...f, fuente_id: fuente.id, owner: OWNER }))
      const { error } = await db.from('biblioteca_fragmentos').insert(filas)
      if (error) throw new Error(error.message)
    }
  } catch (e) {
    await db.from('biblioteca_fuentes').delete().eq('id', fuente.id)   // no dejar libros a medias
    throw e
  }
  return { estado: 'subido', ...resumen }
}

const pdfs = await listarPdfs(ruta)
console.log(`${pdfs.length} PDF encontrados${PRUEBA ? ' (modo prueba: no se sube nada)' : ''}\n`)
let ok = 0, fallos = 0
for (const f of pdfs) {
  process.stdout.write(`• ${basename(f)} … `)
  try {
    const r = await procesar(f)
    console.log(r.estado)
    if (r.fragmentos != null)
      console.log(`    ${r.autor ?? '(sin autor)'} — ${r.titulo} | ${r.paginas} págs, ${r.fragmentos} fragmentos, ${r.conRefs} con referencias, ${r.conSeccion} con capítulo${r.sinTexto ? `, ${r.sinTexto} págs sin texto` : ''}${r.ejemplo ? `\n    ej. ${r.ejemplo}` : ''}`)
    ok++
  } catch (e) {
    console.log('ERROR: ' + e.message)
    fallos++
  }
}
console.log(`\nListo: ${ok} procesados, ${fallos} con error.`)

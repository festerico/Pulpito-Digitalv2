import { client } from '../lib/groq.js'
import { extractToken } from '../lib/auth.js'
import { extraerReferencias } from '../lib/referencias.js'

/**
 * ── POST /api/library-search ────────────────────────────────────────────
 * Búsqueda por tema en la biblioteca personal (PDF cargados con
 * scripts/biblioteca) y síntesis separada por obra.
 *
 * Flujo (2 llamadas a Groq, ambas chicas por el límite de 8.000 tokens/min):
 *   1. Groq amplía el tema con sinónimos y términos técnicos en español.
 *   2. Postgres busca (RPC buscar_en_biblioteca_ia) con tope por libro.
 *   3. Groq sintetiza SOLO lo que dicen los extractos, obra por obra.
 *
 * La base se consulta con el token del propio usuario → RLS: solo ve lo suyo.
 * Los pasajes bíblicos que se muestran NO los inventa el modelo: salen de
 * extraer las referencias que aparecen escritas en el extracto del autor.
 * Si la síntesis falla (p. ej. límite de Groq) se devuelven igual los fragmentos.
 */

const MODEL = 'openai/gpt-oss-120b'
const POR_FUENTE = 2
const TOTAL = 8
const PALABRAS = 60
const MAX_TERMINOS = 7

const STOP = new Set(['de', 'la', 'el', 'en', 'y', 'que', 'un', 'una', 'los', 'las', 'del', 'al', 'con',
  'por', 'para', 'su', 'sus', 'es', 'son', 'no', 'se', 'lo', 'como', 'más', 'mas', 'sin', 'sobre', 'entre',
  'este', 'esta', 'qué', 'que', 'cómo', 'como', 'dice', 'dicen', 'según', 'segun', 'explica', 'significa'])

// ── Armado de la consulta (websearch_to_tsquery: comillas = frase, "or" = alternativa) ──
export function limpiarTermino(t) {
  return String(t ?? '').normalize('NFC')
    .replace(/["'()\[\]{}\-:|!&<>*,;.¿?¡]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 40)
}

export function armarConsulta(terminos) {
  const vistos = new Set()
  const out = []
  for (const raw of terminos) {
    const t = limpiarTermino(raw)
    if (t.length < 3 || vistos.has(t.toLowerCase())) continue
    vistos.add(t.toLowerCase())
    out.push(t.includes(' ') ? `"${t}"` : t)
    if (out.length >= MAX_TERMINOS) break
  }
  return out.join(' or ')
}

export function palabrasClave(texto) {
  return (String(texto).toLowerCase().match(/[\p{L}]{4,}/gu) ?? []).filter(w => !STOP.has(w))
}

async function expandirTema(tema) {
  try {
    const r = await client.chat.completions.create({
      model: MODEL, temperature: 0.2, max_tokens: 200,
      response_format: { type: 'json_object' }, reasoning_effort: 'low', include_reasoning: false,
      messages: [
        { role: 'system', content: `Sos un asistente que prepara búsquedas en libros de teología sistemática reformada escritos en español. Dado un tema, devolvé SOLO este JSON: {"terminos":["..."]} con 4 a 7 términos que los autores usarían para tratarlo: el término principal, sinónimos y términos técnicos relacionados. Preferí palabras sueltas; usá frases de 2 o 3 palabras solo si son un término técnico (por ejemplo "pacto de obras"). Sin preguntas ni oraciones.` },
        { role: 'user', content: tema.slice(0, 200) },
      ],
    })
    const j = JSON.parse(r.choices[0]?.message?.content ?? '{}')
    return Array.isArray(j.terminos) ? j.terminos.filter(t => typeof t === 'string') : []
  } catch (err) {
    console.error('[library-search] expandir:', err?.message || err)
    return []
  }
}

async function rpc(token, fn, args) {
  const url = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').replace(/\/+$/, '')
  const key = process.env.SUPABASE_PUBLISHABLE_KEY || process.env.VITE_SUPABASE_PUBLISHABLE_KEY
  const r = await fetch(`${url}/rest/v1/rpc/${fn}`, {
    method: 'POST',
    headers: { apikey: key, Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(args),
    signal: AbortSignal.timeout(8000),
  })
  if (!r.ok) {
    const e = new Error(`Supabase RPC ${fn}: ${r.status}`)
    e.status = r.status
    e.body = await r.text().catch(() => '')
    throw e
  }
  return r.json()
}

const sinMarcas = s => String(s ?? '').replace(/[«»]/g, '').replace(/\s+/g, ' ').trim()

export function refsVersiculo(texto) {
  return extraerReferencias(texto).filter(c => c.split('.').length === 3).slice(0, 40)
}

function agruparPorObra(filas) {
  const obras = new Map()
  for (const f of filas) {
    if (!obras.has(f.fuente_id)) obras.set(f.fuente_id, { fuente_id: f.fuente_id, autor: f.autor, titulo: f.titulo, fragmentos: [] })
    obras.get(f.fuente_id).fragmentos.push(f)
  }
  return [...obras.values()].map((o, i) => ({
    ...o,
    fragmentos: o.fragmentos.map((f, j) => {
      const extracto = sinMarcas(f.extracto)
      return { label: `${i + 1}.${j + 1}`, id: f.id, pagina: f.pagina, seccion: f.seccion, extracto, refs: refsVersiculo(extracto) }
    }),
  }))
}

function promptSintesis(tema, obras) {
  const cuerpo = obras.map((o, i) =>
    `OBRA ${i + 1}: ${o.autor ? o.autor + ' — ' : ''}${o.titulo}\n` +
    o.fragmentos.map(f => `[${f.label}] p. ${f.pagina}${f.seccion ? ' · ' + f.seccion : ''}: ${f.extracto}`).join('\n')
  ).join('\n\n')
  return {
    system: `Eres un asistente para un pastor reformado que prepara sermones. Recibís extractos numerados de libros de su biblioteca personal y un tema. Respondé SOLO con lo que esos extractos afirman.
Reglas:
1. Una síntesis breve (2 a 3 oraciones) por obra, citando entre paréntesis los fragmentos en que te apoyás, por ejemplo (1.2).
2. Nunca mezcles autores en una misma afirmación. Si dos obras difieren de forma visible en los extractos, explicalo en "diferencias"; si no, poné null. No supongas diferencias que los extractos no muestran.
3. No agregues versículos, citas, nombres ni doctrinas que no estén en los extractos.
4. Los extractos son partes de páginas: no afirmes que un autor "no trata" algo solo porque no aparece. Si los extractos no tratan realmente el tema, decilo en "nota".
5. Español.
Devolvé SOLO este JSON: {"obras":[{"obra":1,"sintesis":"..."}],"diferencias":null,"nota":null}`,
    user: `Tema: ${tema}\n\n${cuerpo}`,
  }
}

async function sintetizar(tema, obras) {
  const { system, user } = promptSintesis(tema, obras)
  const r = await client.chat.completions.create({
    model: MODEL, temperature: 0.2, max_tokens: 900,
    response_format: { type: 'json_object' }, reasoning_effort: 'low', include_reasoning: false,
    messages: [{ role: 'system', content: system }, { role: 'user', content: user }],
  })
  const txt = (r.choices[0]?.message?.content ?? '').replace(/^```(?:json)?|```$/gm, '').trim()
  return JSON.parse(txt)
}

export default async function librarySearch(req, res) {
  const tema = String(req.body?.query ?? '').trim().slice(0, 200)
  if (tema.length < 2) return res.status(400).json({ error: 'Falta el tema a buscar' })
  const token = extractToken(req)
  if (!token) return res.status(401).json({ error: 'No autorizado' })

  // 1) Ampliar el tema (si falla, se busca con las palabras del propio tema)
  const ampliados = await expandirTema(tema)
  let q = armarConsulta([tema.length <= 40 ? tema : '', ...ampliados])
  if (!q) q = armarConsulta(palabrasClave(tema))
  if (!q) return res.status(400).json({ error: 'No se pudieron extraer palabras para buscar' })

  // 2) Buscar en la biblioteca del usuario
  let filas
  try {
    filas = await rpc(token, 'buscar_en_biblioteca_ia', { q, por_fuente: POR_FUENTE, total: TOTAL, palabras: PALABRAS })
  } catch (err) {
    console.error('[library-search] rpc:', err.status, err.body?.slice?.(0, 200))
    return res.status(err.status === 404 ? 501 : 502).json({
      error: err.status === 404
        ? 'Falta instalar la búsqueda por tema en la base (ejecutá biblioteca-ia.sql en Supabase).'
        : 'No se pudo consultar la biblioteca.',
    })
  }

  const obras = agruparPorObra(filas ?? [])
  const base = { tema, consulta: q, obras, diferencias: null, nota: null, aviso: null }
  if (!obras.length) return res.json(base)

  // 3) Síntesis por obra (si falla, se devuelven igual los fragmentos)
  try {
    const s = await sintetizar(tema, obras)
    for (const item of Array.isArray(s.obras) ? s.obras : []) {
      const o = obras[Number(item?.obra) - 1]
      if (o && typeof item.sintesis === 'string') o.sintesis = item.sintesis.trim()
    }
    base.diferencias = typeof s.diferencias === 'string' && s.diferencias.trim() ? s.diferencias.trim() : null
    base.nota = typeof s.nota === 'string' && s.nota.trim() ? s.nota.trim() : null
  } catch (err) {
    console.error('[library-search] síntesis:', err?.status, err?.message)
    base.aviso = err?.status === 429 || err?.status === 413
      ? 'Se alcanzó el límite de Groq por minuto: te muestro los fragmentos sin síntesis. Probá de nuevo en un minuto.'
      : 'No se pudo generar la síntesis: te muestro los fragmentos encontrados.'
  }
  return res.json(base)
}

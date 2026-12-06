import { client } from '../lib/groq.js'
import { CONFESSION_CATALOG } from '../data/confession-catalog.js'
import { CONFESSION_CATALOG_ES } from '../data/confession-catalog-es.js'

/**
 * ── POST /api/confession-search ─────────────────────────────────────────
 * Busca por tema dentro de los documentos confesionales (Heidelberg, Belga,
 * Dort, Westminster, Catecismo Mayor).
 *
 * Por qué el filtrado es local y en español: el catálogo completo
 * (~630 líneas) no entra en el límite de 8.000 tokens/minuto de la cuenta
 * de Groq — ya lo pasaba con los 4 documentos originales. Mandarlo entero
 * en cada búsqueda no es sostenible: cualquier documento nuevo que se
 * agregue en el futuro vuelve a romperlo. La solución: CONFESSION_CATALOG_ES
 * (generado una sola vez por translate-catalog-once.mjs, no en cada
 * request) permite filtrar localmente, sin gastar IA, comparando palabras
 * en español contra español — nada de traducir el tema en cada búsqueda.
 * Solo el subconjunto que sobrevive ese filtro (como mucho ~120 líneas)
 * se manda a la única llamada real, que decide relevancia final. El costo
 * por búsqueda queda acotado sin importar cuántos documentos totales haya.
 *
 * Importante también: estos documentos son resúmenes históricos y
 * humanos de la doctrina, subordinados a la Escritura — nunca se
 * presentan con la misma autoridad que un versículo bíblico. Ese encuadre
 * vive en el frontend (BiblePanel/ToolsPanel), no acá, pero lo dejamos
 * anotado porque también aplica a cómo se redactan estos resultados.
 */
export default async function confessionSearch(req, res) {
  const { query } = req.body
  if (!query || query.trim().length < 2) {
    return res.status(400).json({ error: 'Falta el tema a buscar' })
  }
  const topic = query.trim()

  try {
    // Filtrado local (sin IA): normalizar (minúsculas, sin tildes) y
    // puntuar cada línea del catálogo en español por superposición de
    // palabras con el tema — con coincidencia por prefijo (no exacta)
    // para agarrar variantes morfológicas (ej. "santificación" / "santo").
    const normalize = (s) =>
      s
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
    const STOPWORDS = new Set([
      'de',
      'la',
      'el',
      'en',
      'y',
      'que',
      'un',
      'una',
      'los',
      'las',
      'del',
      'al',
      'con',
      'por',
      'para',
      'su',
      'sus',
      'es',
      'son',
      'no',
      'se',
      'lo',
      'como',
      'mas',
      'más',
      'sin',
      'sobre',
      'entre',
      'este',
      'esta',
      'estos',
      'estas',
      'sobre',
      'desde',
      'hasta',
      'the',
      'of',
      'and',
    ])
    const queryWords = normalize(topic)
      .split(/\W+/)
      .filter((w) => w.length >= 4 && !STOPWORDS.has(w))

    const catalogLinesEn = CONFESSION_CATALOG.trim().split('\n')
    const catalogLinesEs = CONFESSION_CATALOG_ES.trim().split('\n')

    let shortlist
    if (queryWords.length > 0 && catalogLinesEs.length === catalogLinesEn.length) {
      const scored = catalogLinesEs.map((lineEs, idx) => {
        const normLine = normalize(lineEs)
        const lineWords = normLine.split(/\W+/).filter((w) => w.length >= 4)
        let score = 0
        for (const qw of queryWords) {
          const prefixLen = Math.min(5, qw.length)
          const qwPrefix = qw.slice(0, prefixLen)
          if (lineWords.some((lw) => lw.slice(0, prefixLen) === qwPrefix)) score++
        }
        return { idx, score }
      })
      const matched = scored.filter((s) => s.score > 0).sort((a, b) => b.score - a.score)
      shortlist = matched.slice(0, 120).map((s) => catalogLinesEn[s.idx])
    } else {
      shortlist = []
    }
    // Si no hubo match local (tema con palabras muy cortas, o los
    // catálogos EN/ES quedaron desalineados), mandar una porción acotada
    // del catálogo completo es mejor que fallar la búsqueda entera.
    if (shortlist.length === 0) shortlist = catalogLinesEn.slice(0, 120)

    const completion = await client.chat.completions.create({
      model: 'openai/gpt-oss-120b',
      temperature: 0.2,
      max_tokens: 1024,
      response_format: { type: 'json_object' },
      reasoning_effort: 'low',
      include_reasoning: false,
      messages: [
        {
          role: 'system',
          content: `Eres un asistente que ayuda a un pastor reformado a encontrar qué dicen las confesiones y catecismos históricos sobre un tema, para preparar un sermón.

Te paso un catálogo YA PRESELECCIONADO de ítems candidatos (una línea por ítem) con el formato:
documento|id|etiqueta|pista

Los documentos posibles son: heidelberg (Catecismo de Heidelberg), belgic (Confesión Belga), dort (Cánones de Dort), westminster (Confesión de Westminster), westminster_larger (Catecismo Mayor de Westminster).

Dado un tema en español, devolvé los ítems del catálogo cuya "pista" (aunque esté en inglés) trate ese tema, aunque no use las mismas palabras — pensá en sinónimos y en cómo la teología reformada aborda ese tema. Como esta preselección ya filtró el catálogo completo, es posible que ninguno aplique de verdad — en ese caso devolvé {"matches":[]}, no inventes coincidencias forzadas solo porque están en la lista.

Devolvé como máximo 12 ítems, ordenados del más al menos relevante.

Respondé ÚNICAMENTE con un objeto JSON válido, sin texto adicional:
{"matches":[{"doc":"heidelberg","id":"1"},{"doc":"westminster","id":"11.1"}]}`,
        },
        {
          role: 'user',
          content: `Catálogo:\n${shortlist.join('\n')}\n\nTema: "${topic}"`,
        },
      ],
    })

    const message = completion.choices[0].message
    const raw = (message.content || message.reasoning || '').trim()
    if (!raw) throw new Error('El modelo no devolvió contenido')

    let parsed
    try {
      parsed = JSON.parse(raw)
    } catch {
      const match = raw.match(/\{[\s\S]*\}/)
      if (!match) throw new Error('El modelo no devolvió JSON')
      parsed = JSON.parse(match[0])
    }

    const matches = Array.isArray(parsed.matches) ? parsed.matches : []
    return res.json({ matches })
  } catch (err) {
    console.error('[/api/confession-search]', err)
    return res.status(500).json({ error: 'Error buscando en confesiones' })
  }
}

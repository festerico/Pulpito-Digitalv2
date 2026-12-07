import { client } from '../lib/groq.js'
import {
  BOOK_ORDER, blankMatchesPassage, buildPassage, loadBible, locateQuote,
  normalize, passageText, pickPassages, refLabel, resolveBooks, shuffleOptions,
} from '../lib/bibleText.js'

/**
 * ── POST /api/trivia ────────────────────────────────────────────────────────
 *
 * Las preguntas se generan A PARTIR DEL TEXTO BÍBLICO, no de la memoria del modelo:
 *
 *   1. El servidor elige pasajes reales al azar (de los libros del tema), con lo
 *      que la variedad no depende del modelo y no se repite lo mismo.
 *   2. El modelo redacta una pregunta por pasaje y debe copiar la CITA textual
 *      que prueba la respuesta.
 *   3. Filtro mecánico: la cita tiene que estar literalmente en el pasaje (si no,
 *      la pregunta se descarta). La referencia se calcula desde la cita, no la
 *      inventa el modelo.
 *   4. Verificación a ciegas: otra llamada contesta cada pregunta viendo SOLO el
 *      texto, sin saber cuál es la correcta. Si no coincide, se descarta.
 *   5. Se sobregenera y se descarta, así el nivel no baja ni se repite: lo que
 *      queda son las preguntas que el texto realmente respalda.
 */

const MODEL = 'openai/gpt-oss-120b'

const TIPOS = [
  'PERSONAJE: ¿quién hizo/dijo X?, ¿quién era Y?',
  'LUGAR: ¿dónde ocurrió?, ¿a qué lugar fue?',
  'ACONTECIMIENTO: ¿qué pasó?, ¿qué hizo alguien?',
  'ENSEÑANZA: ¿qué dijo o mandó Dios/Jesús/el autor?',
  'DETALLE: un número, nombre u objeto que el texto dice de forma explícita',
]

const DIFICULTAD = {
  Fácil: 'lo central y más evidente del pasaje, que cualquier creyente que lo haya leído reconocería',
  Intermedio: 'un detalle concreto del pasaje que exige haberlo leído con atención',
  Difícil:
    'detalles precisos y poco obvios del pasaje (nombres secundarios, cifras, orden de los hechos, quién dijo qué a quién), siempre explícitos en el texto, con opciones incorrectas muy plausibles',
}

function parseModelJson(raw) {
  const text = (raw || '').trim()
  if (!text) throw new Error('El modelo no devolvió contenido')
  try {
    return JSON.parse(text)
  } catch {
    const m = text.match(/\{[\s\S]*\}/)
    if (!m) throw new Error('El modelo no devolvió JSON')
    return JSON.parse(m[0])
  }
}

// Vercel corta la función a los 60 s (vercel.json): todo el trabajo tiene que
// caber en un presupuesto menor, y cada llamada a la IA tiene su propio tope.
const BUDGET_MS = 48_000
const CALL_TIMEOUT_MS = 24_000
const CHUNK = 8 // pasajes por llamada: varias llamadas chicas en paralelo son más rápidas que una grande

async function callJson({ system, user, maxTokens, effort = 'low', temperature = 0.3, timeout = CALL_TIMEOUT_MS }) {
  const out = await client.chat.completions.create(
    {
      model: MODEL,
      temperature,
      max_tokens: maxTokens,
      response_format: { type: 'json_object' },
      reasoning_effort: effort,
      include_reasoning: false,
      messages: [
        { role: 'system', content: system },
        { role: 'user', content: user },
      ],
    },
    { timeout, maxRetries: 1 },
  )
  const msg = out.choices[0].message
  return parseModelJson(msg.content || msg.reasoning)
}

// Tema libre que no es un libro ("Moisés", "la oración"): el modelo SOLO sugiere
// dónde mirar; el texto de esos pasajes sale de la Biblia, nunca del modelo.
async function suggestPassages(bible, tema, n) {
  try {
    const data = await callJson({
      system:
        'Sos un teólogo experto. Devolvé ÚNICAMENTE JSON: {"pasajes":[{"libro":"ACT","cap":10,"desde":1,"hasta":8}]}. ' +
        '"libro" es el código USFM de 3 caracteres (GEN, EXO, PSA, MAT, JHN, ACT, ROM, 1CO, REV...). Máximo 8 versículos por pasaje.',
      user: `Indicá ${n} pasajes bíblicos distintos y reconocibles que traten sobre: ${tema}.`,
      maxTokens: 800,
      temperature: 0.2,
      timeout: 12_000,
    })
    const list = Array.isArray(data.pasajes) ? data.pasajes : []
    return list
      .map(p => buildPassage(bible, String(p.libro).toUpperCase(), p.cap, Number(p.desde), Math.min(Number(p.hasta), Number(p.desde) + 7)))
      .filter(Boolean)
  } catch {
    return []
  }
}

function buildGenerationPrompt({ passages, tipos, dificultad, edadExtra, tema, seenNote, autoriaRule, versiculo, modoNote }) {
  const system = `Sos un teólogo que redacta preguntas de trivia bíblica EXACTAS. Respondé ÚNICAMENTE con JSON válido, sin markdown.
Formato: {"preguntas":[{"id":1,"pregunta":"...","opciones":["A","B","C","D"],"correcta":0,"cita":"..."}]}
"id" es el número del pasaje del que sale la pregunta. "correcta" es el índice 0-3.

REGLAS (la precisión es lo más importante):
- Usá SOLO el texto de los pasajes entregados. Prohibido usar conocimiento externo, otros pasajes, tradiciones o lo que "se sabe" del relato.
- "cita": copiá PALABRA POR PALABRA, sin cambiar nada y sin números de versículo, el fragmento del pasaje (entre 4 y 40 palabras) donde el texto AFIRMA la respuesta correcta. Si no podés citarlo textualmente, no hagas esa pregunta.
- La respuesta correcta tiene que estar dicha de forma explícita. Nada de deducir, sumar, contar por tu cuenta ni convertir expresiones vagas ("algunos", "varios") en cifras exactas.
- Las 3 opciones incorrectas deben ser plausibles pero FALSAS según el pasaje, y ninguna puede ser también correcta. Prohibido "todas las anteriores", "ninguna" o "A y B".
- Quienes juegan NO ven el pasaje: la pregunta debe entenderse sola (mencioná el personaje, libro o episodio) y no regalar la respuesta.
- Si un pasaje no da para una buena pregunta del tipo pedido, OMITILO. Es mejor devolver menos preguntas que inventar una.
- ${autoriaRule}
${
  versiculo
    ? `- MODO VERSÍCULO INCOMPLETO: "pregunta" debe ser UN versículo del pasaje copiado exactamente, con UNA palabra o frase clave reemplazada por "___" (un solo hueco) y la referencia al final entre paréntesis. Las opciones son candidatas para el hueco: la correcta es la palabra original y las otras encajan gramaticalmente pero son falsas. "cita" es ese versículo completo.\n- ${modoNote}`
    : ''
}`

  const lista = passages
    .map((p, i) => `### PASAJE ${i + 1} — ${refLabel(p.book, p.chapter, p.from, p.to)} — tipo: ${versiculo ? 'VERSÍCULO INCOMPLETO' : tipos[i]}\n${passageText(p)}`)
    .join('\n\n')

  const user = `Dificultad: ${dificultad} — ${DIFICULTAD[dificultad] || 'conocimiento bíblico general'}. Público: ${edadExtra}.
${tema ? `Tema pedido: ${tema} (los pasajes ya fueron elegidos para ese tema; no te salgas del texto).\n` : ''}${seenNote ? `${seenNote}\n` : ''}
Escribí UNA pregunta por pasaje (omití los que no den para una buena), del tipo indicado en cada uno.

${lista}

Respondé solo con el objeto JSON.`
  return { system, user }
}

// Filtro mecánico: estructura + la cita existe en el pasaje + referencia calculada.
function mechanicalCheck(raw, passages, { versiculo, seenNorm }) {
  const p = passages[Number(raw?.id) - 1]
  if (!p) return null
  const pregunta = String(raw.pregunta || '').trim()
  const opciones = Array.isArray(raw.opciones) ? raw.opciones.map(o => String(o ?? '').trim()) : []
  const correcta = raw.correcta
  if (!pregunta || opciones.length !== 4 || opciones.some(o => !o)) return null
  if (new Set(opciones.map(normalize)).size !== 4) return null
  if (!Number.isInteger(correcta) || correcta < 0 || correcta > 3) return null

  const where = locateQuote(p, raw.cita)
  if (!where) return null
  if (versiculo && !blankMatchesPassage(p, pregunta, opciones[correcta])) return null
  if (!versiculo && pregunta.includes('___')) return null

  const head = normalize(pregunta).slice(0, 60)
  if (head.length >= 25 && seenNorm.includes(head)) return null // ya vista hoy

  return { pregunta, opciones, correcta, referencia: refLabel(p.book, p.chapter, where.from, where.to), _p: p, _where: where }
}

// Verificación a ciegas: responde viendo solo el texto, sin saber cuál es la correcta.
async function blindVerify(cands, timeout) {
  if (!cands.length) return []
  const items = cands.map((c, i) => ({
    id: i + 1,
    texto: passageText(c._p, { from: Math.max(c._p.from, c._where.from - 2), to: Math.min(c._p.to, c._where.to + 2) }),
    pregunta: c.pregunta,
    opciones: c.opciones,
  }))
  const data = await callJson({
    system: `Sos un lector cuidadoso. Para cada pregunta de opción múltiple, respondé USANDO EXCLUSIVAMENTE el texto bíblico que se entrega con ella. No uses conocimiento previo ni de otros pasajes.
"eleccion" = índice (0-3) de la única opción que el texto afirma explícitamente.
Usá -1 si el texto no permite afirmar con certeza ninguna opción, si la respuesta exigiría suponer o contar por tu cuenta, o si más de una opción es compatible con el texto.
Devolvé ÚNICAMENTE JSON: {"respuestas":[{"id":1,"eleccion":2}]}`,
    user: JSON.stringify(items, null, 1),
    maxTokens: 800,
    effort: 'low',
    temperature: 0.1,
    timeout,
  })
  const answers = new Map((Array.isArray(data.respuestas) ? data.respuestas : []).map(r => [Number(r.id), Number(r.eleccion)]))
  return cands.filter((c, i) => answers.get(i + 1) === c.correcta)
}

export default async function trivia(req, res) {
  const {
    dificultad = 'Intermedio',
    tema = '',
    edadExtra = 'para jóvenes de 13 a 25 años, con profundidad moderada',
    seenNote = '',
    autoriaNote = '',
    modoNote = '',
    modo = 'normal',
    cantidad = 10,
  } = req.body || {}

  const want = Math.min(10, Math.max(1, parseInt(cantidad, 10) || 10))
  const versiculo = modo === 'versiculo' || String(modoNote).includes('___')
  const seenNorm = normalize(seenNote)
  const autoriaRule =
    autoriaNote ||
    'NUNCA preguntes "¿Quién escribió el libro de X?" cuando el autor coincide con el nombre del libro (Miqueas, Isaías, Lucas, Juan...): la respuesta es obvia.'

  try {
    const bible = await loadBible(req)
    const books = resolveBooks(tema)
    const len = dificultad === 'Difícil' ? 8 : 6

    const exclude = new Set()
    const good = []
    const seenQ = new Set()
    const t0 = Date.now()
    const left = () => BUDGET_MS - (Date.now() - t0)

    // Genera + filtra + verifica un grupo de pasajes. Cada grupo es independiente.
    async function runChunk(passages) {
      const tipos = [...TIPOS].sort(() => Math.random() - 0.5)
      const { system, user } = buildGenerationPrompt({
        passages, tipos: passages.map((_, i) => tipos[i % tipos.length]), dificultad, edadExtra, tema, seenNote, autoriaRule, versiculo, modoNote,
      })
      const gen = await callJson({ system, user, maxTokens: 2500, timeout: Math.max(3000, Math.min(CALL_TIMEOUT_MS, left() - 2000)) })
      const borrador = Array.isArray(gen) ? gen : gen.preguntas
      if (!Array.isArray(borrador)) throw new Error('Respuesta inválida del generador')
      const cands = borrador.map(q => mechanicalCheck(q, passages, { versiculo, seenNorm })).filter(Boolean)
      return blindVerify(cands, Math.max(3000, Math.min(CALL_TIMEOUT_MS, left() - 2000)))
    }

    for (let round = 0; round < 2 && good.length < want; round++) {
      if (round > 0 && left() < 22_000) break // sin tiempo para otra ronda: se devuelve lo verificado
      const need = want - good.length
      const nPass = need + Math.max(2, Math.ceil(need * 0.5)) // se sobregenera: algunas se descartan
      let passages = []
      if (books) passages = pickPassages(bible, books, nPass, { len, exclude })
      else {
        passages = (await suggestPassages(bible, tema, nPass)).slice(0, nPass)
        if (passages.length < 2) passages = pickPassages(bible, BOOK_ORDER, nPass, { len, exclude })
      }
      if (!passages.length) break

      const chunks = []
      for (let i = 0; i < passages.length; i += CHUNK) chunks.push(passages.slice(i, i + CHUNK))
      const results = await Promise.allSettled(chunks.map(runChunk))
      for (const r of results) {
        if (r.status === 'rejected') { console.error('[/api/trivia] grupo falló:', r.reason?.message || r.reason); continue }
        for (const v of r.value) {
          const k = normalize(v.pregunta)
          if (seenQ.has(k)) continue
          seenQ.add(k)
          good.push({ pregunta: v.pregunta, opciones: v.opciones, correcta: v.correcta, referencia: v.referencia })
        }
      }
    }

    if (!good.length) {
      return res.status(502).json({ error: 'No se pudieron generar preguntas verificadas con el texto bíblico. Intentá de nuevo.' })
    }
    return res.json({ preguntas: good.slice(0, want).map(q => shuffleOptions(q)) })
  } catch (err) {
    console.error('[/api/trivia]', err)
    return res.status(500).json({ error: 'Error generando trivia' })
  }
}

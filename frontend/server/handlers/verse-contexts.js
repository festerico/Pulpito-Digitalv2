import { client } from '../lib/groq.js'

/**
 * ── POST /api/verse-contexts ────────────────────────────────────────────
 */
export default async function verseContexts(req, res) {
  const { topic, verses } = req.body
  if (!topic || !verses || !Array.isArray(verses) || verses.length === 0)
    return res.status(400).json({ error: 'Faltan datos' })

  const verseList = verses
    .slice(0, 12)
    .map((v) => `- ${v.ref}: "${v.text}"`)
    .join('\n')

  try {
    const completion = await client.chat.completions.create({
      model: 'openai/gpt-oss-120b',
      max_tokens: 2048,
      response_format: { type: 'json_object' },
      reasoning_effort: 'low',
      include_reasoning: false,
      messages: [
        {
          role: 'system',
          content: `Eres un exégeta bíblico. Tu tarea es describir el contexto histórico-literario de versículos bíblicos de manera objetiva y descriptiva.

IMPORTANTE: No hagas interpretación doctrinal, no hagas teología sistemática, no afirmes qué "enseña" el texto sobre ninguna doctrina. Solo describí el entorno histórico y literario del versículo tal como existió en su momento original.

Para cada versículo proporcioná exactamente estos cuatro campos:
- genero: género literario del libro (Narrativa, Epístola, Poesía, Profecía, Apocalíptico, o Sabiduría)
- contexto_inmediato: qué ocurre en el pasaje que rodea al versículo (2-3 oraciones, sin interpretación doctrinal, solo descripción de la situación)
- destinatarios: a quién fue escrito originalmente el libro (comunidad, persona, circunstancia histórica)
- lugar_en_libro: en qué momento del argumento del libro aparece este versículo (1 oración)

Respondé ÚNICAMENTE con un objeto JSON válido donde cada clave es la referencia exacta del versículo tal como fue recibida.
Sin texto adicional, sin explicaciones, sin markdown, sin bloques de código.

Formato esperado:
{
  "Romanos 8:28": {
    "genero": "Epístola",
    "contexto_inmediato": "Pablo concluye una sección extensa sobre la vida guiada por el Espíritu. Los versículos anteriores hablan de la intercesión del Espíritu en la oración de los creyentes.",
    "destinatarios": "La comunidad cristiana de Roma, compuesta por judíos y gentiles creyentes que Pablo aún no había visitado personalmente.",
    "lugar_en_libro": "Cierre de los capítulos 5–8, que forman el argumento central sobre la seguridad y la nueva vida del justificado."
  }
}`,
        },
        {
          role: 'user',
          content: `Tema buscado: "${topic}"\n\nVersículos:\n${verseList}`,
        },
      ],
    })

    const message = completion.choices[0].message
    const raw = (message.content || message.reasoning || '').trim()
    let contexts = {}
    try {
      contexts = JSON.parse(raw)
    } catch {
      const match = raw.match(/\{[\s\S]*\}/)
      if (match) {
        try {
          contexts = JSON.parse(match[0])
        } catch {
          console.error('[/api/verse-contexts] Error parseando JSON:', raw)
        }
      } else {
        console.error('[/api/verse-contexts] Error parseando JSON:', raw)
      }
    }
    return res.json({ contexts })
  } catch (err) {
    console.error('[/api/verse-contexts]', err)
    return res.status(500).json({ error: 'Error generando contextos' })
  }
}

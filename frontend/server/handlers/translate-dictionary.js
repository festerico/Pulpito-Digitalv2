import { client } from '../lib/groq.js'

/**
 * ── POST /api/translate-dictionary ──────────────────────────────────────
 * Traduce al español el término y la(s) definición(es) de un ítem del
 * diccionario bíblico (Easton's / Smith's, texto original en inglés,
 * 1863-1897). Igual que /api/translate-confession: se llama solo bajo
 * demanda, cuando el usuario abre un término puntual, y el resultado se
 * cachea del lado del cliente en Supabase — se paga una sola vez por
 * término, nunca más.
 */
export default async function translateDictionary(req, res) {
  const { term = '', definitions = [] } = req.body
  if (!term || !Array.isArray(definitions) || definitions.length === 0) {
    return res.status(400).json({ error: 'Faltan term o definitions' })
  }

  // Si el término trae definición de ambas fuentes (Easton + Smith), se
  // combinan en un solo texto de entrada — el modelo devuelve una sola
  // traducción fusionada, no una por fuente.
  const combined = definitions
    .map((d) => d.text)
    .join('\n\n')
    .slice(0, 8000)

  try {
    const completion = await client.chat.completions.create({
      model: 'openai/gpt-oss-120b',
      temperature: 0.1,
      max_tokens: 4096,
      response_format: { type: 'json_object' },
      reasoning_effort: 'low',
      include_reasoning: false,
      messages: [
        {
          role: 'system',
          content: `Eres un traductor especializado en diccionarios y enciclopedias bíblicas históricas del siglo XIX (Easton's Bible Dictionary, Smith's Bible Dictionary).
Traducí el texto del inglés al español conservando el registro descriptivo/enciclopédico del original — nombres propios, lugares, costumbres y datos históricos, no doctrina.
Usá la forma estándar en español de los nombres propios bíblicos (ej: "Aaron" → "Aarón", "Jerusalem" → "Jerusalén", "Moses" → "Moisés"), la misma que usarían traducciones como la RV1960 o la NBLA.
También traducí el término/encabezado en sí (no solo el cuerpo) a la forma en que aparecería como entrada en un diccionario bíblico en español — natural, no necesariamente palabra por palabra (ej: "Ephesians, Epistle to" → "Efesios, Epístola a los"; "Kings, The Books of" → "Reyes, Libros de"; "Birth" → "Nacimiento").
Si el texto original combina definiciones de dos fuentes distintas (separadas por un salto de línea doble), fusionalas en una sola traducción coherente y sin repetir información redundante entre ambas.
No agregues comentario propio ni interpretación doctrinal — es una traducción fiel de un texto de referencia histórico.

Respondé ÚNICAMENTE con un objeto JSON válido, sin texto adicional, sin markdown, sin bloques de código.
Formato exacto: {"term_es":"...","definition_es":"..."}`,
        },
        {
          role: 'user',
          content: `Término: "${term}"\n\nDefinición(es):\n${combined}`,
        },
      ],
    })

    const message = completion.choices[0].message
    const raw = (message.content || message.reasoning || '').trim()
    if (!raw) throw new Error('El modelo no devolvió contenido')

    let translated
    try {
      translated = JSON.parse(raw)
    } catch {
      const match = raw.match(/\{[\s\S]*\}/)
      if (!match) throw new Error('El modelo no devolvió JSON')
      translated = JSON.parse(match[0])
    }
    if (
      typeof translated.term_es !== 'string' ||
      !translated.term_es.trim() ||
      typeof translated.definition_es !== 'string' ||
      !translated.definition_es.trim()
    ) {
      throw new Error('Respuesta inválida del traductor')
    }

    return res.json({ term_es: translated.term_es, definition_es: translated.definition_es })
  } catch (err) {
    console.error('[/api/translate-dictionary]', err)
    return res.status(500).json({ error: 'Error traduciendo' })
  }
}

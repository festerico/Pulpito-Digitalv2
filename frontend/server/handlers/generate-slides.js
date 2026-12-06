import { client } from '../lib/groq.js'

/**
 * ── POST /api/generate-slides ───────────────────────────────────────────────
 */
export default async function generateSlides(req, res) {
  const { sermonText } = req.body
  if (!sermonText || sermonText.length < 50)
    return res.status(400).json({ error: 'El texto del sermón es demasiado corto' })

  // Antes se cortaba a 6.000 caracteres sin avisar — para un sermón típico
  // de 25 minutos (~21.000 caracteres) eso significaba que la IA nunca
  // veía el 70% del sermón: todo lo que pasa después de la introducción
  // quedaba afuera en silencio. 20.000 caracteres cubre la enorme mayoría
  // de sermones reales de punta a punta (gpt-oss-120b tiene contexto de
  // 128k tokens, esto ni se acerca al límite). Si aun así hay que cortar,
  // se lo decimos al frontend en vez de ocultarlo.
  const MAX_CHARS = 20000
  const truncated = sermonText.length > MAX_CHARS
  const textForAI = truncated ? sermonText.slice(0, MAX_CHARS) : sermonText

  // Cantidad de diapositivas proporcional a la extensión — un devocional
  // corto forzado a 6-10 diapositivas queda relleno; un sermón largo
  // forzado al mismo tope queda demasiado comprimido.
  const wordCount = textForAI.trim().split(/\s+/).length
  let slideRange = '6 y 10'
  if (wordCount < 600) slideRange = '4 y 7'
  else if (wordCount > 2800) slideRange = '9 y 14'

  try {
    const completion = await client.chat.completions.create({
      model: 'openai/gpt-oss-120b',
      temperature: 0.4,
      max_tokens: 3072,
      response_format: { type: 'json_object' },
      reasoning_effort: 'low',
      include_reasoning: false,
      messages: [
        {
          role: 'system',
          content: `Eres un asistente que convierte sermones en estructuras de diapositivas para presentaciones.

El sermón te llega con marcado tipo markdown: las líneas que empiezan con "#" o "##" son los títulos de sección que el PASTOR ya definió (Introducción, Punto 1, Punto 2, Conclusión, etc.) — respetá esa estructura como guía principal para organizar las diapositivas, en vez de inventar una organización distinta. Las líneas que empiezan con ">" son citas bíblicas textuales.

Analizá el sermón COMPLETO de punta a punta — asegurate de representar proporcionalmente la introducción, TODOS los puntos principales que encuentres (no solo el primero) y la conclusión/aplicación. No te concentres solo en el comienzo del texto.

Generá entre ${slideRange} diapositivas bien estructuradas.

REGLAS ESTRICTAS:
- Respondé ÚNICAMENTE con un objeto JSON válido, sin texto adicional, sin markdown, sin bloques de código.
- Formato exacto: {"slides": [ { "title": "...", "subtitle": "...", "points": ["..."], "verse": "...", "imageQuery": "..." }, ... ]}
- La primera diapositiva es siempre la de título.
- Cada diapositiva tiene este formato exacto:
  { "title": "Título breve y poderoso", "subtitle": "Solo para la primera diapositiva (opcional)", "points": ["Punto 1", "Punto 2", "Punto 3"], "verse": "Referencia bíblica: texto corto (opcional)", "imageQuery": "palabras clave en inglés para buscar una foto de fondo" }
- Los "points" son máximo 4 por slide, frases cortas de 5-12 palabras.
- El campo "verse" solo cuando el slide tiene un versículo clave.
- La primera diapositiva (título) NO tiene "points", puede tener "subtitle" y "verse".
- La última diapositiva es siempre de cierre/conclusión con 2-3 puntos de aplicación.
- Títulos impactantes, que inviten a reflexión. Nada genérico.
- Todo en español, EXCEPTO "imageQuery".

CAMPO "imageQuery" (para buscar una foto real de banco gratuito como fondo de esa diapositiva):
- SIEMPRE en INGLÉS (los bancos de fotos indexan mejor en inglés), 3 a 6 palabras.
- Describe una ESCENA CONCRETA Y FOTOGRAFIABLE relacionada con el contenido de esa diapositiva específica — no una idea abstracta.
  Ejemplos buenos: "shepherd sheep field sunset", "open bible wooden table", "empty church pews light", "person praying alone silhouette", "storm clouds over mountains", "candle flame dark room".
  Ejemplos MALOS (demasiado abstractos, no se pueden fotografiar): "faith and hope", "God's grace", "salvation theme".
- Si el contenido de la diapositiva es demasiado abstracto o doctrinal como para sugerir una escena razonable, usá una imagen genérica pero digna acorde al tono general del sermón (ej: "open bible soft light", "quiet church interior").`,
        },
        { role: 'user', content: `Sermón:\n\n${textForAI}` },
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

    const slides = Array.isArray(parsed) ? parsed : parsed.slides
    if (!Array.isArray(slides) || slides.length === 0) {
      throw new Error('El modelo no devolvió diapositivas válidas')
    }

    return res.json({ slides, truncated, originalLength: sermonText.length })
  } catch (err) {
    console.error('[/api/generate-slides]', err)
    return res.status(500).json({ error: 'Error generando diapositivas' })
  }
}

import { client } from '../lib/groq.js'

/**
 * ── POST /api/translate-confession ──────────────────────────────────────
 * Traduce una pregunta/respuesta de un catecismo/confesión reformada al
 * español. Se llama solo bajo demanda (cuando el usuario elige "ver" una
 * coincidencia) — el resultado se cachea en Supabase del lado del cliente,
 * así esta traducción se paga una sola vez por pregunta, nunca más.
 */
export default async function translateConfession(req, res) {
  const { question = '', answer = '', title = '' } = req.body
  if (!answer) return res.status(400).json({ error: 'Falta el campo answer' })

  try {
    const completion = await client.chat.completions.create({
      model: 'openai/gpt-oss-120b',
      temperature: 0.1, // traducción, no creatividad
      max_tokens: 4096, // artículos largos (ej. Confesión Belga) necesitan más espacio que una pregunta de catecismo — sin esto la respuesta se corta a mitad del JSON y rompe el parseo
      response_format: { type: 'json_object' }, // fuerza JSON válido del lado del modelo, no depende de que "prometa" respetar el formato
      reasoning_effort: 'low', // tarea simple (traducir), no hace falta razonamiento profundo — además reduce la chance de que la respuesta quede a mitad de camino en el campo de razonamiento en vez de "content"
      include_reasoning: false, // gpt-oss puede mandar parte de la respuesta a message.reasoning en vez de message.content — esto lo evita
      messages: [
        {
          role: 'system',
          content: `Eres un traductor teológico especializado en confesiones y catecismos reformados históricos (siglos XVI-XVII).
Traducí el texto del inglés al español conservando el registro formal y preciso propio de un catecismo confesional — el mismo tono que usan las traducciones históricas al español de la Confesión de Westminster o el Catecismo de Heidelberg.
No parafrasees ni simplifiques: es una traducción fiel de un documento doctrinal histórico, no una versión moderna.
Conservá términos técnicos reformados en su forma estándar en español (ej: "justificación", "santificación", "gracia irresistible", "elección incondicional").

Respondé ÚNICAMENTE con un objeto JSON válido, sin texto adicional, sin markdown, sin bloques de código.
Formato exacto: {"title":"...","question":"...","answer":"..."}
Si "question" o "title" vienen vacíos en el original, dejalos como string vacío en la respuesta — no inventes un título si no te lo pasaron.`,
        },
        {
          role: 'user',
          content: `${title ? `Título del artículo: "${title}"\n` : ''}Pregunta: "${question}"\nRespuesta: "${answer}"`,
        },
      ],
    })

    // gpt-oss a veces igual deja la respuesta real en el campo "reasoning"
    // aunque se pida lo contrario (bug reportado por otros desarrolladores
    // en el foro de Groq) — si "content" viene vacío, probamos ahí antes
    // de rendirnos.
    const message = completion.choices[0].message
    const raw = (message.content || message.reasoning || '').trim()
    if (!raw) throw new Error('El modelo no devolvió contenido')

    let translated
    try {
      translated = JSON.parse(raw)
    } catch {
      // Aun con response_format json_object esto no debería pasar, pero
      // por las dudas: buscar el primer bloque {...} dentro de la
      // respuesta en vez de rendirse directo.
      const match = raw.match(/\{[\s\S]*\}/)
      if (!match) throw new Error('El modelo no devolvió JSON')
      translated = JSON.parse(match[0])
    }
    if (typeof translated.answer !== 'string' || !translated.answer.trim()) {
      throw new Error('Respuesta inválida del traductor')
    }

    return res.json({
      question: translated.question || '',
      answer: translated.answer,
      title: translated.title || '',
    })
  } catch (err) {
    console.error('[/api/translate-confession]', err)
    return res.status(500).json({ error: 'Error traduciendo' })
  }
}

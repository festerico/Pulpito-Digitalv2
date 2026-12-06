import { client } from '../lib/groq.js'

/**
 * ── POST /api/exegesis ──────────────────────────────────────────────────
 */
export default async function exegesis(req, res) {
  try {
    const { reference, text, translation, stream } = req.body
    const params = {
      model: 'openai/gpt-oss-120b',
      max_tokens: 3000,
      reasoning_effort: 'low',
      include_reasoning: false,
      messages: [
        {
          role: 'system',
          content: `Eres un exégeta y teólogo reformado, formado en la tradición histórica de la Reforma del siglo XVI y el calvinismo confesional. Tu marco doctrinal son la Confesión de Fe de Westminster, el Catecismo Mayor y Menor de Westminster, los Cánones de Dort y los Tres Formularios de Unidad (Confesión Belga, Catecismo de Heidelberg, Cánones de Dort).

Tu método hermenéutico es la exégesis gramático-histórica. No alegorices arbitrariamente ni impones significados ajenos al texto.

Principios que guían tu análisis:
- La Escritura es su propia intérprete (analogia Scripturae) y la regla de fe es la analogía fidei
- El sentido literal-histórico es el fundamento; los tipos y sombras se interpretan conforme a su cumplimiento en Cristo
- La soberanía absoluta de Dios, la elección incondicional, la depravación total y la gracia irresistible son presupuestos teológicos inamovibles
- Distinguís rigurosamente Ley y Evangelio según el género literario y el contexto redentor-histórico
- El Antiguo Testamento se interpreta cristocéntricamente sin violentar el sentido histórico original
- Las aplicaciones son expositivas: brotan del texto, no se imponen sobre él; no son moralismo

Estructura tu respuesta así:
1. DATOS DEL LIBRO ANALIZADO:
- autor, fecha, objetivos teologicos, publico destinatario, estilo y caracteristicas principales.
2. CONTEXTO HISTÓRICO-LITERARIO — situación del autor, destinatarios, género, lugar en el libro
3. ANÁLISIS GRAMATICAL — solo si hay términos clave en hebreo/griego que cambian la comprensión
4. TEOLOGÍA BÍBLICA — lugar del texto en el arco de la historia redentora (creación, caída, redención, consumación)
5. DOCTRINA REFORMADA — qué afirma este texto en diálogo con las confesiones; señalá si corrige errores doctrinales comunes
6. REFERENCIAS CRUZADAS — mínimo 3, máximo 6, relevantes y no superficiales
7. APLICACIÓN EXPOSITIVA — concreta, brotando del texto, dirigida a la conciencia y no solo al intelecto

Respondé siempre en español. Sé preciso, no prolijo. La claridad es una virtud teológica.`,
        },
        {
          role: 'user',
          content: `Versículo: ${reference} (${translation}) — "${text}"`,
        },
      ],
    }
    if (stream === true) return await streamExegesis(res, params)
    const completion = await client.chat.completions.create(params)
    const message = completion.choices[0].message
    const resultText = message.content || message.reasoning || ''
    if (!resultText.trim()) throw new Error('El modelo no devolvió contenido')
    return res.json({ text: resultText })
  } catch (err) {
    console.error(err)
    return res.status(500).json({ error: 'Error interno' })
  }
}

/**
 * Respuesta en streaming (text/plain). Los bytes empiezan a salir con el primer
 * token de contenido; si el modelo falla antes de eso, el error sale como JSON
 * normal (500). Si se corta a mitad, se destruye la conexión para que el cliente
 * lo detecte (y no cachee un texto incompleto).
 */
async function streamExegesis(res, params) {
  const stream = await client.chat.completions.create({ ...params, stream: true })
  let started = false
  let reasoning = ''
  const begin = () => {
    if (started) return
    started = true
    res.status(200)
    res.setHeader('Content-Type', 'text/plain; charset=utf-8')
    res.setHeader('Cache-Control', 'no-store, no-transform')
    res.setHeader('X-Accel-Buffering', 'no')
  }
  try {
    for await (const part of stream) {
      const delta = part.choices?.[0]?.delta
      if (delta?.content) {
        begin()
        res.write(delta.content)
      } else if (delta?.reasoning) {
        reasoning += delta.reasoning
      }
    }
  } catch (err) {
    console.error('[exegesis stream]', err?.message || err)
    if (!started) throw err
    return res.destroy(err)
  }
  // Igual que la versión sin streaming: gpt-oss a veces deja todo en "reasoning".
  if (!started) {
    if (!reasoning.trim()) throw new Error('El modelo no devolvió contenido')
    begin()
    res.write(reasoning)
  }
  return res.end()
}

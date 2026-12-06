import { client } from '../lib/groq.js'

/**
 * ── POST /api/trivia ────────────────────────────────────────────────────────
 */
export default async function trivia(req, res) {
  const {
    dificultad = 'Intermedio',
    tema = '',
    edadExtra = 'para jóvenes de 13 a 25 años, con profundidad moderada',
    seenNote = '',
    autoriaNote = '',
    modoNote = 'Incluir variedad de tipos: personajes, lugares, hechos, enseñanzas, cronología.',
    modo = 'normal',
  } = req.body

  const desc =
    {
      Fácil: 'preguntas básicas conocidas por cualquier creyente',
      Intermedio: 'preguntas que requieren conocimiento bíblico moderado',
      Difícil: 'preguntas detalladas que requieren estudio profundo',
    }[dificultad] || 'preguntas de conocimiento bíblico general'

  const temaPrompt = tema
    ? `El tema o libro específico es: "${tema}". Todas las preguntas deben ser sobre este tema.`
    : 'Las preguntas pueden ser de cualquier parte del Antiguo y Nuevo Testamento.'

  const autoriaRule =
    autoriaNote ||
    'NUNCA hagas preguntas del tipo "¿Quién escribió el libro de X?" cuando el nombre del autor coincide con el nombre del libro (ej: Miqueas, Ezequiel, Isaías, Jeremías, Amós, Abdías, Jonás, Nahúm, Habacuc, Sofonías, Hageo, Zacarías, Malaquías, Oseas, Joel, Josué, Rut, Job, Lucas, Marcos, Juan). La respuesta es obvia por el nombre del libro.'

  try {
    // ── Paso 1: Generar preguntas con temperatura baja ────────────────────
    const gen = await client.chat.completions.create({
      model: 'openai/gpt-oss-120b',
      temperature: 0.3,
      max_tokens: 2500,
      response_format: { type: 'json_object' },
      reasoning_effort: 'low',
      include_reasoning: false,
      messages: [
        {
          role: 'system',
          content: `Sos un teólogo experto en la Biblia que genera preguntas de trivia EXACTAS y VERIFICADAS para grupos cristianos.
Respondé ÚNICAMENTE con un objeto JSON válido, sin texto adicional, sin markdown, sin bloques de código.
Formato exacto: {"preguntas": [ {"pregunta":"...","opciones":["A","B","C","D"],"correcta":0,"referencia":"Libro Cap:Vers"}, ... ]}
"correcta" es el índice 0-3.

PRECISIÓN BÍBLICA — CRÍTICO:
- Antes de escribir cada pregunta, verificá mentalmente el versículo exacto.
- La respuesta correcta debe coincidir EXACTAMENTE con lo que dice el texto bíblico en esa referencia.
- Si hay variaciones entre evangelios paralelos (ej: Mateo vs Marcos), especificá en la pregunta a qué libro te referís.
- NO mezcles versículos similares de distintos libros.
- Las opciones incorrectas deben ser plausibles pero claramente erróneas para alguien que conoce el texto.

PROHIBICIÓN DE AUTORÍA:
- ${autoriaRule}

VARIEDAD DE TIPOS (2 de cada uno):
- PERSONAJES: ¿quién hizo X?, ¿quién era Y?
- LUGARES: ¿dónde ocurrió?, ¿a qué lugar fue?
- ACONTECIMIENTOS: ¿qué pasó?, ¿cuánto tiempo duró?
- ENSEÑANZAS: ¿qué dijo Dios/Jesús?, ¿qué mandato dio?
- DETALLES: números, cantidades, orden de eventos`,
        },
        {
          role: 'user',
          content: `Generá exactamente 10 preguntas de trivia bíblica.
Dificultad: ${dificultad} (${desc}), ${edadExtra}.
${temaPrompt}
${modoNote}
${seenNote ? seenNote + '\n' : ''}Verificá cada respuesta contra el texto bíblico antes de incluirla.
Respondé solo con el objeto JSON.`,
        },
      ],
    })

    const genMsg = gen.choices[0].message
    const raw1 = (genMsg.content || genMsg.reasoning || '').trim()
    if (!raw1) throw new Error('El modelo no devolvió contenido en el paso 1')
    let parsed1
    try {
      parsed1 = JSON.parse(raw1)
    } catch {
      const match = raw1.match(/\{[\s\S]*\}/)
      if (!match) throw new Error('El modelo no devolvió JSON en el paso 1')
      parsed1 = JSON.parse(match[0])
    }
    const borrador = Array.isArray(parsed1) ? parsed1 : parsed1.preguntas
    if (!Array.isArray(borrador)) throw new Error('Respuesta inválida en paso 1')

    // ── Paso 2: Validación — revisar y corregir errores factuales ─────────
    const validation = await client.chat.completions.create({
      model: 'openai/gpt-oss-120b',
      temperature: 0.1, // muy conservador — solo correcciones, no creatividad
      max_tokens: 3000,
      response_format: { type: 'json_object' },
      reasoning_effort: 'low',
      include_reasoning: false,
      messages: [
        {
          role: 'system',
          content: `Sos un teólogo revisor experto en la Biblia. Tu única tarea es revisar preguntas de trivia bíblica y corregir errores factuales.
Respondé ÚNICAMENTE con un objeto JSON válido, sin texto adicional, sin markdown.
Formato exacto: {"preguntas": [ {"pregunta":"...","opciones":["A","B","C","D"],"correcta":0,"referencia":"Libro Cap:Vers"}, ... ]}

REGLAS DE REVISIÓN:
1. Verificá que la respuesta correcta (índice "correcta") coincida EXACTAMENTE con lo que dice el versículo indicado en "referencia".
2. Si la respuesta correcta es errónea, corregí el índice "correcta" o reescribí la pregunta/opciones para que sean precisas.
3. Si un versículo no existe o la referencia es incorrecta, corregila o eliminá la pregunta reemplazándola por una correcta sobre el mismo tema.
4. Prestá especial atención a: mandatos de Jesús, números y cantidades, nombres de lugares, diferencias entre evangelios paralelos.
5. Si una pregunta está correcta, dejala exactamente igual.
6. Devolvé siempre exactamente 10 preguntas.
${modo === 'versiculo' ? '7. Las preguntas con "___" son INTENCIONALES. NO completes el hueco. Solo corregí el índice "correcta" si es necesario.' : ''}
${
  modo === 'quiendijo'
    ? `7. MODO "¿QUIÉN LO DIJO?" — REGLA MÁS IMPORTANTE: la respuesta correcta SIEMPRE debe ser QUIÉN HABLA, NUNCA el autor del libro.
ERROR FRECUENTE A CORREGIR: en los libros proféticos (Isaías, Jeremías, Ezequiel, Daniel, Amós, Oseas, Miqueas, etc.) DIOS es quien habla, no el profeta. El profeta solo escribe/transmite.
EJEMPLOS DE CORRECCIONES OBLIGATORIAS:
- Jeremías 1:5 "Antes que te formara en el vientre te conocí" → respuesta correcta: DIOS (no Jeremías)
- Isaías 41:10 "No temas, porque yo estoy contigo" → respuesta correcta: DIOS (no Isaías)
- Isaías 43:1 "No temas, porque yo te redimí" → respuesta correcta: DIOS (no Isaías)
- Ezequiel 36:26 "Os daré corazón nuevo" → respuesta correcta: DIOS (no Ezequiel)
- Cualquier versículo que diga "dice Jehová", "dice el Señor", "yo soy tu Dios" → respuesta: DIOS o JEHOVÁ
Si encontrás una pregunta donde el nombre del profeta/escritor es la respuesta "correcta" pero DIOS es quien habla, CORREGÍ el índice "correcta" al que corresponda a "Dios" o "Jehová" entre las opciones. Si ninguna opción dice "Dios" o "Jehová", reescribí las opciones para incluirlo.`
    : ''
}`,
        },
        {
          role: 'user',
          content: `Revisá y corregí estas preguntas de trivia bíblica. Verificá cada respuesta contra el texto exacto del versículo:

${JSON.stringify(borrador, null, 2)}

Devolvé el objeto JSON corregido, formato {"preguntas": [...]}`,
        },
      ],
    })

    const valMsg = validation.choices[0].message
    const raw2 = (valMsg.content || valMsg.reasoning || '').trim()
    if (!raw2) throw new Error('El modelo no devolvió contenido en el paso 2')
    let parsed2
    try {
      parsed2 = JSON.parse(raw2)
    } catch {
      const match = raw2.match(/\{[\s\S]*\}/)
      if (!match) throw new Error('El modelo no devolvió JSON en el paso 2')
      parsed2 = JSON.parse(match[0])
    }
    const preguntas = Array.isArray(parsed2) ? parsed2 : parsed2.preguntas
    if (!Array.isArray(preguntas) || preguntas.length === 0) throw new Error('Respuesta inválida en paso 2')

    return res.json({ preguntas })
  } catch (err) {
    console.error('[/api/trivia]', err)
    return res.status(500).json({ error: 'Error generando trivia' })
  }
}

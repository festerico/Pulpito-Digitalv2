import { client } from './groq.js'

// ── punctuateTranscript ────────────────────────────────────────────────────
// Whisper transcribe literalmente lo que se dijo: si el que dicta dice
// "coma", "punto", "dos puntos" o "punto y aparte" con intención de marcar
// puntuación, esas palabras quedan como texto plano ("coma" en vez de ",").
// Esta función le pasa el texto crudo a un modelo de chat de Groq (no de
// transcripción) para que decida, según el CONTEXTO de toda la frase, cuáles
// de esas palabras son comandos de puntuación y cuáles son parte real de la
// oración (ej: "que no se coma todo" no debe tocarse).
//
// Se usa un modelo aparte del de transcripción porque Whisper solo transcribe
// audio a texto — no "entiende" intención, así que la única forma de resolver
// la ambigüedad es con un segundo paso de lenguaje sobre el texto ya transcripto.
export async function punctuateTranscript(text) {
  if (!text || !text.trim()) return text

  try {
    const completion = await client.chat.completions.create({
      model: 'openai/gpt-oss-120b',
      temperature: 0, // nada de creatividad — es una tarea determinística de formato
      reasoning_effort: 'low', // tarea simple, no hace falta razonamiento profundo
      include_reasoning: false, // gpt-oss puede mandar parte de la respuesta a message.reasoning en vez de message.content — esto lo evita
      messages: [
        {
          role: 'system',
          content: `Sos un corrector de transcripciones de dictado por voz en español. Recibís texto transcripto literalmente de audio y tu única tarea es decidir, palabra por palabra según el CONTEXTO de la oración, cuándo el hablante dijo una palabra como COMANDO para insertar un signo de puntuación, y cuándo esa misma palabra es parte normal del contenido de la oración.

Reemplazá SOLO cuando sea claramente un comando de puntuación:
- "punto" → "."
- "punto y aparte" o "punto aparte" → "." y empezar un párrafo nuevo (salto de línea doble)
- "coma" → ","
- "dos puntos" → ":"

NO reemplaces cuando la palabra es parte del significado de la oración. Ejemplos que NO deben tocarse:
- "que no se coma todo" (verbo comer)
- "entró en coma" (sustantivo médico)
- "hasta cierto punto" (expresión, no comando)
- "en ese punto de la historia" (sustantivo)

Después de aplicar un "." o "punto y aparte", la primera letra de la palabra siguiente debe ir en mayúscula si empieza una oración nueva.

No cambies ninguna otra palabra, no corrijas ortografía, no resumas ni agregues contenido. Devolvé ÚNICAMENTE el texto final, sin explicaciones, sin comillas, sin markdown.`,
        },
        { role: 'user', content: text },
      ],
    })

    // gpt-oss a veces deja la respuesta real en el campo "reasoning" aunque
    // se pida lo contrario — si "content" viene vacío, probamos ahí antes
    // de rendirnos y devolver el texto crudo.
    const result = (completion.choices[0]?.message?.content || completion.choices[0]?.message?.reasoning || '').trim()
    return result || text
  } catch (err) {
    // Si falla la corrección, no rompemos el dictado — devolvemos el texto
    // crudo de Whisper tal cual, que es mejor que nada.
    console.error('[punctuateTranscript]', err)
    return text
  }
}

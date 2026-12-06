import { client } from '../lib/groq.js'

/**
 * ── POST /api/bible-search ──────────────────────────────────────────────
 */
export default async function bibleSearch(req, res) {
  const { query, exclude } = req.body
  if (!query) return res.status(400).json({ error: 'Falta el campo query' })

  // exclude: referencias ya mostradas en una búsqueda anterior sobre el
  // mismo tema (formato "USFM.capítulo.versículo", ej "ROM.3.26") — se
  // usa para "Ver más resultados": sin esto, pedirle "más" al modelo
  // sobre el mismo tema devuelve las mismas 8-15 de siempre, porque no
  // tiene forma de saber qué ya se le mostró al usuario.
  const excludeList = Array.isArray(exclude) ? exclude.slice(0, 100) : []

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
          content: `Eres un teólogo reformado experto en las Escrituras.
Tu tarea es devolver referencias bíblicas relevantes para un tema o consulta dada, agrupadas por subtema.

REGLAS ESTRICTAS:
- Respondé ÚNICAMENTE con un objeto JSON válido, sin texto adicional, sin explicaciones, sin markdown, sin bloques de código.
- Formato exacto: {"refs": [ { "usfm": "ROM", "chapter": "3", "verse": "26", "grupo": "Nombre del subtema" }, ... ]}
- El campo "grupo" es un nombre corto (2-5 palabras) que describe el subtema al que pertenece ese versículo dentro del tema buscado. Usá entre 2 y 5 grupos distintos según la riqueza del tema.
- Usá los códigos USFM estándar: GEN, EXO, LEV, NUM, DEU, JOS, JDG, RUT, 1SA, 2SA, 1KI, 2KI, 1CH, 2CH, EZR, NEH, EST, JOB, PSA, PRO, ECC, SNG, ISA, JER, LAM, EZK, DAN, HOS, JOL, AMO, OBA, JON, MIC, NAM, HAB, ZEP, HAG, ZEC, MAL, MAT, MRK, LUK, JHN, ACT, ROM, 1CO, 2CO, GAL, EPH, PHP, COL, 1TH, 2TH, 1TI, 2TI, TIT, PHM, HEB, JAS, 1PE, 2PE, 1JN, 2JN, 3JN, JUD, REV
- Devolvé entre 8 y 15 referencias en total, ordenadas por grupo y luego por relevancia.
- Solo referencias que realmente hablen del tema, no menciones superficiales.
${
  excludeList.length > 0
    ? `- IMPORTANTE: el usuario ya vio estas referencias en una búsqueda anterior sobre el mismo tema — NO las repitas, devolvé otras distintas que también apliquen: ${excludeList.join(', ')}
- Si ya no quedan más referencias genuinamente relevantes sin repetir las anteriores, devolvé menos de 8 (incluso un array vacío) en vez de forzar menciones superficiales solo para completar el número.`
    : ''
}

Ejemplo para el tema "la justicia de Dios":
{"refs": [
  { "usfm": "ROM", "chapter": "3", "verse": "26", "grupo": "Justificación forense" },
  { "usfm": "GAL", "chapter": "2", "verse": "16", "grupo": "Justificación forense" },
  { "usfm": "ISA", "chapter": "45", "verse": "21", "grupo": "Atributo divino" },
  { "usfm": "PSA", "chapter": "89", "verse": "14", "grupo": "Atributo divino" },
  { "usfm": "REV", "chapter": "19", "verse": "2",  "grupo": "Juicio escatológico" }
]}`,
        },
        {
          role: 'user',
          content: `Tema: "${query}"`,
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
    const refs = Array.isArray(parsed) ? parsed : parsed.refs
    if (!Array.isArray(refs)) throw new Error('El modelo no devolvió referencias válidas')
    return res.json({ refs })
  } catch (err) {
    console.error('[/api/bible-search]', err)
    return res.status(500).json({ error: 'Error en búsqueda semántica' })
  }
}

import { client } from '../lib/groq.js'

/**
 * ── POST /api/search/semantic ───────────────────────────────────────────
 * Referencias cruzadas para UN versículo puntual (paralelos, alusiones,
 * cumplimiento tipológico, mismo tema doctrinal). Distinto de /api/bible-search,
 * que busca referencias para un TEMA amplio.
 */
export default async function semanticSearch(req, res) {
  const { query, reference, limit = 5 } = req.body
  if (!query) return res.status(400).json({ error: 'Falta el campo query' })

  const maxRefs = Math.min(Math.max(parseInt(limit) || 5, 1), 10)

  try {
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
          content: `Eres un teólogo reformado experto en referencias cruzadas bíblicas (cross-references), al estilo de la Biblia de Referencia Thompson o las notas de la Reina-Valera de Estudio.

Tu tarea: dado el TEXTO de un versículo puntual, devolver otros versículos genuinamente relacionados con ÉL — no con el tema general del libro.

TIPOS DE RELACIÓN VÁLIDOS (priorizá en este orden):
1. PARALELOS LITERARIOS — el mismo episodio o dicho narrado en otro libro (ej. evangelios sinópticos).
2. CITAS DIRECTAS — un texto del NT que cita explícitamente este pasaje del AT, o viceversa.
3. CUMPLIMIENTO TIPOLÓGICO — una promesa, figura o sombra del AT y su cumplimiento en Cristo en el NT (o a la inversa).
4. ECO TEMÁTICO ESPECÍFICO — un versículo que usa la MISMA frase, imagen o concepto teológico preciso (no un tema genérico como "amor de Dios" sino algo concreto como "cordero sin mancha", "circuncisión del corazón", etc.)

REGLAS ESTRICTAS:
- Respondé ÚNICAMENTE con un objeto JSON válido, sin texto adicional, sin explicaciones, sin markdown, sin bloques de código.
- Formato exacto: {"refs": [ { "usfm": "ROM", "chapter": "3", "verse": "26" }, ... ]}
- Usá códigos USFM estándar: GEN, EXO, LEV, NUM, DEU, JOS, JDG, RUT, 1SA, 2SA, 1KI, 2KI, 1CH, 2CH, EZR, NEH, EST, JOB, PSA, PRO, ECC, SNG, ISA, JER, LAM, EZK, DAN, HOS, JOL, AMO, OBA, JON, MIC, NAM, HAB, ZEP, HAG, ZEC, MAL, MAT, MRK, LUK, JHN, ACT, ROM, 1CO, 2CO, GAL, EPH, PHP, COL, 1TH, 2TH, 1TI, 2TI, TIT, PHM, HEB, JAS, 1PE, 2PE, 1JN, 2JN, 3JN, JUD, REV
- NO incluyas el versículo de origen en la lista de resultados.
- Solo versículos donde la conexión sea real y verificable, no asociaciones vagas o forzadas.
- Devolvé entre 3 y ${maxRefs} referencias, ordenadas de mayor a menor relevancia.
- Si no encontrás suficientes referencias genuinamente relacionadas, devolvé menos en vez de inventar conexiones débiles.`,
        },
        {
          role: 'user',
          content: `Versículo de origen${reference ? ` (${reference})` : ''}: "${query}"

Devolvé las referencias cruzadas más relevantes para ESTE versículo específico.`,
        },
      ],
    })

    const message = completion.choices[0].message
    const raw = (message.content || message.reasoning || '').trim()
    let refs = []
    if (raw) {
      try {
        const parsed = JSON.parse(raw)
        refs = Array.isArray(parsed) ? parsed : parsed.refs || []
      } catch {
        const match = raw.match(/\{[\s\S]*\}/)
        if (match) {
          try {
            const parsed = JSON.parse(match[0])
            refs = Array.isArray(parsed) ? parsed : parsed.refs || []
          } catch {
            console.error('[/api/search/semantic] Error parseando JSON:', raw)
          }
        }
      }
    }
    return res.json({ refs })
  } catch (err) {
    console.error('[/api/search/semantic]', err)
    return res.status(500).json({ error: 'Error en búsqueda de referencias cruzadas' })
  }
}

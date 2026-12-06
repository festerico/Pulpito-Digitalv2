import { client } from '../lib/groq.js'

/**
 * ── POST /api/generate-palette ──────────────────────────────────────────────
 */
export default async function generatePalette(req, res) {
  const { bgHex } = req.body
  if (!bgHex || !/^[0-9a-fA-F]{6}$/.test(bgHex))
    return res.status(400).json({ error: 'Color inválido. Enviá un hex de 6 caracteres sin #.' })
  try {
    const completion = await client.chat.completions.create({
      model: 'openai/gpt-oss-120b',
      max_tokens: 500,
      response_format: { type: 'json_object' },
      reasoning_effort: 'low',
      include_reasoning: false,
      messages: [
        {
          role: 'system',
          content: `Eres un experto en diseño y accesibilidad de color para presentaciones.
Dado un color de fondo en hex, devolvés los colores complementarios ideales para una presentación de diapositivas eclesiástica/bíblica.
REGLAS:
- Respondé ÚNICAMENTE con un objeto JSON, sin texto adicional, sin markdown.
- Formato exacto: { "title": "RRGGBB", "text": "RRGGBB", "accent": "RRGGBB", "verseBg": "RRGGBB" }
- "title": color para títulos grandes — debe tener contraste WCAG AA mínimo con el fondo (ratio ≥ 4.5:1), elegante, cálido si el fondo es oscuro.
- "text": color para texto de cuerpo — ligeramente menos brillante que title, cómodo para leer.
- "accent": color de acento/decorativo — vibrante pero armonioso con el fondo, para bullets y líneas.
- "verseBg": color para la barra de versículos — variante más oscura o más clara del fondo, nunca igual.
- Solo colores hex de 6 caracteres, SIN el símbolo #.
- Considerá si el fondo es claro u oscuro y ajustá todos los colores en consecuencia.`,
        },
        { role: 'user', content: `Color de fondo: ${bgHex}` },
      ],
    })
    const message = completion.choices[0].message
    const raw = (message.content || message.reasoning || '').trim()
    if (!raw) throw new Error('El modelo no devolvió contenido')

    let pal
    try {
      pal = JSON.parse(raw)
    } catch {
      const match = raw.match(/\{[\s\S]*\}/)
      if (!match) throw new Error('El modelo no devolvió JSON')
      pal = JSON.parse(match[0])
    }
    // Validar que todos los campos sean hex válidos
    const fields = ['title', 'text', 'accent', 'verseBg']
    for (const f of fields) {
      if (!pal[f] || !/^[0-9a-fA-F]{6}$/.test(pal[f])) throw new Error(`Campo inválido: ${f} = ${pal[f]}`)
    }
    return res.json({ palette: { bg: bgHex, ...pal } })
  } catch (err) {
    console.error('[/api/generate-palette]', err)
    return res.status(500).json({ error: 'Error generando paleta' })
  }
}

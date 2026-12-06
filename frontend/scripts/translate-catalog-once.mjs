// Traduce el catálogo confesional (confession-catalog.js) al español, UNA
// SOLA VEZ, y genera confession-catalog-es.js con el mismo formato y el
// mismo orden de líneas (doc|id|label|pista_es).
//
// Por qué existe esto: /api/confession-search necesita filtrar localmente
// el catálogo (sin gastar IA) para no volver a pasarse del límite de
// tokens/minuto de Groq. Para que ese filtrado local funcione hay que
// comparar palabras en el MISMO idioma que lo que escribe el usuario
// (español) — el catálogo original está en inglés (fuente sin traducir).
// Traducir en cada búsqueda es gasto repetido de algo que nunca cambia;
// esto lo hace una sola vez y lo cachea como archivo estático.
//
// CÓMO CORRERLO (una sola vez, después de cada vez que se agregue un
// documento nuevo al catálogo):
//   cd api/
//   GROQ_API_KEY=tu_key node translate-catalog-once.mjs
//
// Tarda unos minutos (lotes chicos, con pausas, para no pasarse del
// límite de tokens/minuto de la cuenta). Al terminar, sube
// confession-catalog-es.js junto con el resto — ese archivo SÍ va al
// repo, no hace falta correr esto de nuevo salvo que cambie el catálogo.

import OpenAI from 'openai'
import { readFileSync, writeFileSync } from 'fs'

const GROQ_API_KEY = process.env.GROQ_API_KEY
if (!GROQ_API_KEY) {
  console.error('Falta GROQ_API_KEY en el entorno. Corré: GROQ_API_KEY=tu_key node translate-catalog-once.mjs')
  process.exit(1)
}

const client = new OpenAI({ apiKey: GROQ_API_KEY, baseURL: 'https://api.groq.com/openai/v1' })

const BATCH_SIZE = 50 // líneas por llamada — bien lejos del límite de 8000 tokens/min
const PAUSE_MS = 4000 // pausa entre llamadas, conservador para no pisar el límite

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms))
}

async function translateBatch(items) {
  // items: [{ i, hint }] — i es el índice de línea original, hint el texto en inglés
  const completion = await client.chat.completions.create({
    model: 'openai/gpt-oss-120b',
    temperature: 0.1,
    max_tokens: 3000,
    response_format: { type: 'json_object' },
    reasoning_effort: 'low',
    include_reasoning: false,
    messages: [
      {
        role: 'system',
        content: `Traducí al español cada frase de este catálogo de catecismos/confesiones reformadas (preguntas o resúmenes cortos de artículos). Registro teológico formal, terminología reformada estándar (la que usarían la RV1960/NBLA y catecismos reformados ya publicados en español) — no traducción literal palabra por palabra si suena forzado.
Mantené el mismo orden y el mismo índice "i" de cada ítem.
Respondé ÚNICAMENTE con JSON: {"translations":[{"i":0,"es":"..."},{"i":1,"es":"..."}]}`,
      },
      { role: 'user', content: JSON.stringify(items) },
    ],
  })
  const message = completion.choices[0].message
  const raw = (message.content || message.reasoning || '').trim()
  const match = raw.match(/\{[\s\S]*\}/)
  const parsed = JSON.parse(match ? match[0] : raw)
  if (!Array.isArray(parsed.translations)) throw new Error('Respuesta sin "translations"')
  return parsed.translations
}

async function main() {
  const srcPath = new URL('../server/data/confession-catalog.js', import.meta.url)
  const src = readFileSync(srcPath, 'utf-8')

  const bodyMatch = src.match(/`([\s\S]*)`/)
  if (!bodyMatch) throw new Error('No se pudo extraer el contenido del template literal de confession-catalog.js')
  const lines = bodyMatch[1].trim().split('\n')

  const parsed = lines.map((line, i) => {
    const parts = line.split('|')
    const hint = parts.slice(3).join('|') // por si el hint tuviera alguna barra vertical
    return { i, doc: parts[0], id: parts[1], label: parts[2], hint }
  })

  console.log(`Total de líneas a traducir: ${parsed.length}`)
  const results = new Array(parsed.length)

  for (let start = 0; start < parsed.length; start += BATCH_SIZE) {
    const batch = parsed.slice(start, start + BATCH_SIZE).map((p) => ({ i: p.i, hint: p.hint }))
    process.stdout.write(`Traduciendo líneas ${start}-${start + batch.length - 1}... `)
    try {
      const translations = await translateBatch(batch)
      for (const t of translations) {
        if (typeof t.i === 'number' && typeof t.es === 'string') {
          results[t.i] = t.es
        }
      }
      console.log('OK')
    } catch (err) {
      console.log('FALLÓ:', err.message)
      // dejamos esas líneas sin traducir (se completan con el hint en
      // inglés como respaldo) en vez de frenar todo el proceso
    }
    if (start + BATCH_SIZE < parsed.length) await sleep(PAUSE_MS)
  }

  const outLines = parsed.map((p, i) => {
    const es = results[i] || p.hint // respaldo: si falló la traducción, queda en inglés esa línea puntual
    return `${p.doc}|${p.id}|${p.label}|${es}`
  })

  const missing = parsed.filter((_, i) => !results[i]).length
  if (missing > 0) {
    console.warn(
      `\nOJO: ${missing} líneas quedaron sin traducir (en inglés) — revisá el log de arriba para ver qué lotes fallaron. Podés volver a correr el script, no rompe nada (solo pisa el archivo de salida).`,
    )
  }

  const header = `// Catálogo confesional traducido al español — generado UNA VEZ por
// translate-catalog-once.mjs a partir de confession-catalog.js. Se usa
// solo para el filtrado LOCAL (sin IA) en /api/confession-search; el
// catálogo en inglés (confession-catalog.js) se sigue mandando a la
// llamada real, sin cambios. Si se agrega un documento nuevo al catálogo,
// correr este script de nuevo para regenerar este archivo.
export const CONFESSION_CATALOG_ES = \`${outLines.join('\n')}\`
`

  const outPath = new URL('../server/data/confession-catalog-es.js', import.meta.url)
  writeFileSync(outPath, header, 'utf-8')
  console.log(`\nListo. Escribí confession-catalog-es.js (${outLines.length} líneas, ${missing} sin traducir).`)
}

main().catch((err) => {
  console.error('Error fatal:', err)
  process.exit(1)
})

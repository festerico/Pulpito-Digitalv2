import { searchUnsplash, searchPexels } from '../lib/stockPhotos.js'

/**
 * ── POST /api/slide-image ───────────────────────────────────────────────────
 * Busca UNA foto real que coincida con "query" (el imageQuery que propuso
 * la IA, o uno editado a mano por el usuario). "excludeIds" evita repetir
 * una foto ya usada en otra diapositiva del mismo sermón.
 */
export default async function slideImage(req, res) {
  const { query, excludeIds = [] } = req.body
  if (!query || !query.trim()) return res.status(400).json({ error: 'Falta query de búsqueda' })

  try {
    let image = null
    try {
      image = await searchUnsplash(query.trim(), excludeIds)
    } catch (err) {
      console.error('[searchUnsplash]', err?.response?.data || err.message)
    }
    if (!image) {
      try {
        image = await searchPexels(query.trim(), excludeIds)
      } catch (err) {
        console.error('[searchPexels]', err?.response?.data || err.message)
      }
    }
    // Si no hay keys configuradas o ninguno de los dos encontró nada,
    // devolvemos 200 con image:null — no es un error del sistema, la
    // diapositiva simplemente se queda con su color de fondo sólido.
    return res.json({ image })
  } catch (err) {
    console.error('[/api/slide-image]', err)
    return res.status(500).json({ error: 'Error buscando foto' })
  }
}

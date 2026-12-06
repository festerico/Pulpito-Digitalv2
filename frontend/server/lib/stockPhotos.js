import axios from 'axios'

// ── Fondos con fotos reales (Unsplash / Pexels) ─────────────────────────────
// La IA en /api/generate-slides no genera imágenes: solo propone palabras
// clave de búsqueda ("imageQuery") por diapositiva. Estas funciones buscan
// una foto REAL que coincida en un banco gratuito. Se intenta Unsplash
// primero y, si falla o no hay resultados, se cae a Pexels — así ninguno
// de los dos queda como punto único de falla.
//
// IMPORTANTE (cumplimiento de los términos de Unsplash):
// - Las keys nunca se exponen al cliente, todo pasa por este backend.
// - Los links de crédito al fotógrafo/Unsplash llevan parámetros utm_source,
//   como exige la guía de la API.
// - Cuando el usuario efectivamente USA una foto (se confirma en una
//   diapositiva), se dispara el endpoint download_location de Unsplash
//   vía /api/slide-image-download — es un requisito de su guía de API,
//   no algo opcional.
export const UTM = 'utm_source=pulpito_digital&utm_medium=referral'

export async function searchUnsplash(query, excludeIds) {
  if (!process.env.UNSPLASH_ACCESS_KEY) return null
  const response = await axios.get('https://api.unsplash.com/search/photos', {
    headers: { Authorization: `Client-ID ${process.env.UNSPLASH_ACCESS_KEY}` },
    params: { query, per_page: 10, orientation: 'landscape', content_filter: 'high' },
    timeout: 8000,
  })
  const results = (response.data?.results || []).filter((p) => !excludeIds.includes(p.id))
  if (results.length === 0) return null
  // Variedad: elegimos al azar entre los primeros candidatos en vez de
  // devolver siempre el primer resultado — si no, todos los sermones
  // terminan con la misma foto para keywords parecidas.
  const pick = results[Math.floor(Math.random() * Math.min(results.length, 6))]
  return {
    id: pick.id,
    source: 'unsplash',
    url: pick.urls?.regular,
    thumbUrl: pick.urls?.small,
    width: pick.width,
    height: pick.height,
    photographer: pick.user?.name || 'Desconocido',
    photographerUrl: pick.user?.links?.html ? `${pick.user.links.html}?${UTM}` : null,
    sourceUrl: pick.links?.html ? `${pick.links.html}?${UTM}` : null,
    downloadLocation: pick.links?.download_location || null,
  }
}

export async function searchPexels(query, excludeIds) {
  if (!process.env.PEXELS_API_KEY) return null
  const response = await axios.get('https://api.pexels.com/v1/search', {
    headers: { Authorization: process.env.PEXELS_API_KEY },
    params: { query, per_page: 10, orientation: 'landscape' },
    timeout: 8000,
  })
  const results = (response.data?.photos || []).filter((p) => !excludeIds.includes(String(p.id)))
  if (results.length === 0) return null
  const pick = results[Math.floor(Math.random() * Math.min(results.length, 6))]
  return {
    id: String(pick.id),
    source: 'pexels',
    url: pick.src?.large2x || pick.src?.large,
    thumbUrl: pick.src?.medium,
    width: pick.width,
    height: pick.height,
    photographer: pick.photographer || 'Desconocido',
    photographerUrl: pick.photographer_url || null,
    sourceUrl: pick.url || null,
    downloadLocation: null, // Pexels no requiere trigger de descarga como Unsplash
  }
}

// ── Allowlist anti-SSRF ──────────────────────────────────────────────────────
export const MAX_IMAGE_BYTES = 10 * 1024 * 1024
const IMAGE_HOSTS = new Set(['images.unsplash.com', 'plus.unsplash.com', 'images.pexels.com'])

function parseHttps(value) {
  try {
    const u = new URL(String(value))
    return u.protocol === 'https:' && !u.username && !u.password ? u : null
  } catch {
    return null
  }
}

export function isAllowedImageUrl(value) {
  const u = parseHttps(value)
  return !!u && IMAGE_HOSTS.has(u.hostname)
}

export function isAllowedDownloadLocation(value) {
  const u = parseHttps(value)
  return !!u && u.hostname === 'api.unsplash.com' && u.pathname.startsWith('/photos/')
}

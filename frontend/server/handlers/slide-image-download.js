import axios from 'axios'
import { isAllowedImageUrl, isAllowedDownloadLocation, MAX_IMAGE_BYTES } from '../lib/stockPhotos.js'

/**
 * ── POST /api/slide-image-download ──────────────────────────────────────────
 * Se llama UNA vez, cuando el usuario efectivamente confirma que una foto
 * queda en su diapositiva (no en cada búsqueda). Hace dos cosas:
 * 1) Si es de Unsplash, dispara su endpoint download_location — obligatorio
 *    según la guía de la API cuando una foto se "usa" de verdad.
 * 2) Descarga la imagen del lado del servidor y la devuelve en base64, para
 *    que el frontend la pueda incrustar en el .pptx / .jpg exportado sin
 *    depender de que el navegador pueda leer los píxeles de una imagen de
 *    otro dominio (problema de CORS con <canvas>).
 */
export default async function slideImageDownload(req, res) {
  const { url: imageUrl, downloadLocation, source } = req.body
  if (!imageUrl) return res.status(400).json({ error: 'Falta url de la imagen' })
  // Anti-SSRF: solo bajamos imágenes de los CDN de los bancos de fotos, y el
  // Client-ID de Unsplash solo viaja hacia api.unsplash.com.
  if (!isAllowedImageUrl(imageUrl)) return res.status(400).json({ error: 'URL de imagen no permitida' })
  if (downloadLocation && !isAllowedDownloadLocation(downloadLocation))
    return res.status(400).json({ error: 'downloadLocation no permitido' })

  try {
    if (source === 'unsplash' && downloadLocation && process.env.UNSPLASH_ACCESS_KEY) {
      // No dejamos que un fallo acá rompa la descarga real de la imagen —
      // es un ping de cumplimiento, no algo crítico para el usuario.
      axios
        .get(downloadLocation, {
          headers: { Authorization: `Client-ID ${process.env.UNSPLASH_ACCESS_KEY}` },
          timeout: 5000,
        })
        .catch((err) => console.error('[unsplash download-trigger]', err?.response?.data || err.message))
    }

    const imgResponse = await axios.get(imageUrl, {
      responseType: 'arraybuffer',
      timeout: 15000,
      maxRedirects: 0,
      maxContentLength: MAX_IMAGE_BYTES,
    })
    const contentType = imgResponse.headers['content-type'] || 'image/jpeg'
    if (!/^image\//i.test(contentType)) return res.status(415).json({ error: 'El recurso no es una imagen' })
    const base64 = Buffer.from(imgResponse.data).toString('base64')
    return res.json({ dataUri: `data:${contentType};base64,${base64}` })
  } catch (err) {
    console.error('[/api/slide-image-download]', err?.response?.data || err.message)
    return res.status(500).json({ error: 'Error descargando la foto' })
  }
}

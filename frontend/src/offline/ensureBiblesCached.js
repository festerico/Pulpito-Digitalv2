// Fuerza el precache de las 5 traducciones al primer uso con conexión,
// en vez de depender de que el usuario abra cada una manualmente
// (que es lo que hoy causa que falten Biblias offline en dispositivos
// que nunca las tocaron todas estando online).
//
// Usa el mismo cacheName ('bibles-cache') que la regla runtimeCaching
// de vite.config.js, así el CacheFirst del SW encuentra estos archivos
// ya guardados y no vuelve a pedir red.

const BIBLE_FILES = [
  '/bibles/nbla.json',
  '/bibles/ntv.json',
  '/bibles/rv1960.json',
  '/bibles/nvi.json',
  '/bibles/lbla.json',
]

const CACHE_NAME = 'bibles-cache'

export async function ensureBiblesCached(onProgress) {
  if (!('caches' in window)) return

  const cache = await caches.open(CACHE_NAME)
  let done = 0

  for (const path of BIBLE_FILES) {
    const already = await cache.match(path)
    if (already) {
      done++
      onProgress?.(done, BIBLE_FILES.length)
      continue
    }

    try {
      const response = await fetch(path)
      if (response.ok) {
        await cache.put(path, response.clone())
      }
    } catch (err) {
      // Sin red o falló la descarga: se reintentará la próxima vez
      // que la app arranque online. No bloquea el resto del flujo.
      console.warn(`[Biblias] No se pudo cachear ${path}`, err)
    }

    done++
    onProgress?.(done, BIBLE_FILES.length)
  }
}

// Tabla de rutas de la API.
//
//   bucket  → grupo de rate limit (ver lib/rateLimit.js)
//   maxBody → tamaño máximo del body en bytes (header Content-Length)
//   load    → import dinámico: cada función carga solo lo que usa
//
// Para agregar un endpoint: crear server/handlers/<nombre>.js (export default
// async (req, res) => …) y sumar una línea acá.

const KB = 1024
const MB = 1024 * KB

export const ROUTES = [
  {
    method: 'GET',
    path: /^\/api\/bible\/[^/]+\/[^/]+\/[^/]+$/,
    bucket: 'light',
    load: () => import('./handlers/bible-chapter.js'),
  },
  { method: 'GET', path: '/api/verse', bucket: 'light', load: () => import('./handlers/verse.js') },

  {
    method: 'POST',
    path: '/api/exegesis',
    bucket: 'ai',
    maxBody: 64 * KB,
    load: () => import('./handlers/exegesis.js'),
  },
  {
    method: 'POST',
    path: '/api/bible-search',
    bucket: 'ai',
    maxBody: 64 * KB,
    load: () => import('./handlers/bible-search.js'),
  },
  {
    method: 'POST',
    path: '/api/confession-search',
    bucket: 'ai',
    maxBody: 64 * KB,
    load: () => import('./handlers/confession-search.js'),
  },
  {
    method: 'POST',
    path: '/api/search/semantic',
    bucket: 'ai',
    maxBody: 64 * KB,
    load: () => import('./handlers/semantic-search.js'),
  },
  {
    method: 'POST',
    path: '/api/verse-contexts',
    bucket: 'ai',
    maxBody: 64 * KB,
    load: () => import('./handlers/verse-contexts.js'),
  },
  {
    method: 'POST',
    path: '/api/generate-palette',
    bucket: 'ai',
    maxBody: 4 * KB,
    load: () => import('./handlers/generate-palette.js'),
  },
  { method: 'POST', path: '/api/trivia', bucket: 'ai', maxBody: 64 * KB, load: () => import('./handlers/trivia.js') },
  {
    method: 'POST',
    path: '/api/translate-confession',
    bucket: 'ai',
    maxBody: 64 * KB,
    load: () => import('./handlers/translate-confession.js'),
  },
  {
    method: 'POST',
    path: '/api/translate-dictionary',
    bucket: 'ai',
    maxBody: 64 * KB,
    load: () => import('./handlers/translate-dictionary.js'),
  },
  {
    method: 'POST',
    path: '/api/slide-image',
    bucket: 'ai',
    maxBody: 16 * KB,
    load: () => import('./handlers/slide-image.js'),
  },

  {
    method: 'POST',
    path: '/api/generate-slides',
    bucket: 'heavy',
    maxBody: 512 * KB,
    load: () => import('./handlers/generate-slides.js'),
  },
  {
    method: 'POST',
    path: '/api/slide-image-download',
    bucket: 'heavy',
    maxBody: 16 * KB,
    load: () => import('./handlers/slide-image-download.js'),
  },
  // Vercel corta el body en ~4.5 MB.
  {
    method: 'POST',
    path: '/api/transcribe',
    bucket: 'heavy',
    maxBody: 4.3 * MB,
    load: () => import('./handlers/transcribe.js'),
  },
]

const DEFAULT_MAX_BODY = 64 * KB

const matches = (route, pathname) =>
  typeof route.path === 'string' ? route.path === pathname : route.path.test(pathname)

/** @returns {{ route: object|null, allowed: string[] }} */
export function findRoute(method, pathname) {
  const byPath = ROUTES.filter((r) => matches(r, pathname))
  const route = byPath.find((r) => r.method === method) || null
  return {
    route: route && { ...route, maxBody: route.maxBody ?? DEFAULT_MAX_BODY },
    allowed: [...new Set(byPath.map((r) => r.method))],
  }
}

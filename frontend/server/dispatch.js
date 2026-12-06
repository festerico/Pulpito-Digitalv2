// Despachador de la API. Orden: ruta → auth → rate limit → body → handler.
// Funciona igual en Vercel (req/res nativos) y en el servidor de desarrollo
// (Express), porque solo usa req.url/method/headers/body y res.status().json().
import { authenticate, AuthConfigError } from './lib/auth.js'
import { checkRateLimit } from './lib/rateLimit.js'
import { findRoute } from './routes.js'

export async function dispatch(req, res) {
  res.setHeader('X-Content-Type-Options', 'nosniff')

  let pathname
  try {
    pathname = new URL(req.url, 'http://localhost').pathname.replace(/\/+$/, '')
  } catch {
    return res.status(400).json({ error: 'URL inválida' })
  }

  const { route, allowed } = findRoute(req.method, pathname)
  if (!route) {
    if (allowed.length) {
      res.setHeader('Allow', allowed.join(', '))
      return res.status(405).json({ error: 'Método no permitido' })
    }
    return res.status(404).json({ error: 'Ruta no encontrada' })
  }

  // 1) Autenticación
  let user
  try {
    user = await authenticate(req)
  } catch (err) {
    console.error('[auth]', err.message)
    return err instanceof AuthConfigError
      ? res.status(500).json({ error: 'Servidor mal configurado' })
      : res.status(503).json({ error: 'Servicio de autenticación no disponible' })
  }
  if (!user) {
    res.setHeader('WWW-Authenticate', 'Bearer')
    return res.status(401).json({ error: 'No autorizado' })
  }

  // 2) Rate limit
  const rl = await checkRateLimit(user.id, route.bucket)
  res.setHeader('X-RateLimit-Limit', String(rl.limit))
  res.setHeader('X-RateLimit-Remaining', String(rl.remaining))
  if (!rl.ok) {
    res.setHeader('Retry-After', String(rl.retryAfter))
    return res.status(429).json({ error: 'Demasiadas solicitudes. Probá de nuevo en un rato.' })
  }

  // 3) Body
  if (req.method === 'POST') {
    const len = Number(req.headers['content-length'] || 0)
    if (len > route.maxBody) return res.status(413).json({ error: 'Solicitud demasiado grande' })
    if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body))
      return res.status(400).json({ error: 'Cuerpo inválido' })
  }

  // 4) Handler
  try {
    const mod = await route.load()
    return await mod.default(req, res)
  } catch (err) {
    console.error(`[api ${pathname}]`, err?.message || err)
    if (!res.headersSent) return res.status(500).json({ error: 'Error interno' })
  }
}

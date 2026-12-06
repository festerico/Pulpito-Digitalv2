// Verificación del usuario con Supabase Auth.
//
// El frontend manda el access_token de la sesión como `Authorization: Bearer`.
// Lo validamos contra /auth/v1/user (sin dependencias nuevas y respetando
// revocaciones). Se cachea 60 s por token para no sumar latencia a cada request.
//
// Variables (server): SUPABASE_URL y SUPABASE_PUBLISHABLE_KEY.
// Si no existen se usan VITE_SUPABASE_URL / VITE_SUPABASE_PUBLISHABLE_KEY, que
// en Vercel también están disponibles para las funciones.

const TTL_MS = 60_000
const MAX_CACHE = 500
const cache = new Map()

export class AuthConfigError extends Error {}

function config() {
  const url = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL
  const key = process.env.SUPABASE_PUBLISHABLE_KEY || process.env.VITE_SUPABASE_PUBLISHABLE_KEY
  if (!url || !key) throw new AuthConfigError('Faltan SUPABASE_URL / SUPABASE_PUBLISHABLE_KEY')
  return { url: url.replace(/\/+$/, ''), key }
}

export function extractToken(req) {
  const header = req.headers?.authorization || ''
  const m = /^Bearer\s+(\S+)$/i.exec(header)
  return m ? m[1] : null
}

/**
 * @returns {Promise<{id: string, email: string|null} | null>} null = no autenticado
 * @throws  AuthConfigError (mal configurado) o Error (Supabase no disponible)
 */
export async function authenticate(req) {
  const token = extractToken(req)
  if (!token) return null

  const hit = cache.get(token)
  if (hit && hit.exp > Date.now()) return hit.user

  const { url, key } = config()
  const r = await fetch(`${url}/auth/v1/user`, {
    headers: { apikey: key, Authorization: `Bearer ${token}` },
    signal: AbortSignal.timeout(5000),
  })
  if (r.status === 401 || r.status === 403) return null
  if (!r.ok) throw new Error(`Supabase Auth respondió ${r.status}`)

  const u = await r.json()
  if (!u?.id) return null

  const user = { id: u.id, email: u.email || null }
  if (cache.size >= MAX_CACHE) cache.clear()
  cache.set(token, { user, exp: Date.now() + TTL_MS })
  return user
}

export const _clearAuthCache = () => cache.clear()

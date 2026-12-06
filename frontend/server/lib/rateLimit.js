// Rate limit por usuario, ventana fija de 1 hora.
//
// Backend: Upstash Redis / Vercel KV vía REST si hay credenciales
// (UPSTASH_REDIS_REST_URL + _TOKEN, o KV_REST_API_URL + _TOKEN). Es el único
// modo con límite GLOBAL entre instancias serverless.
// Sin credenciales: contador en memoria — limita por instancia, mejor que nada
// pero NO es un tope duro en producción.

export const WINDOW_SEC = 3600

// Requests por usuario y hora. Ajustar acá.
export const LIMITS = {
  light: 600, // lectura bíblica
  ai: 90, // llamadas a modelo / búsquedas
  heavy: 30, // diapositivas, dictado por voz, descarga de imágenes
}

const memory = new Map() // key → { count, resetAt }

function redisConfig() {
  const url = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL
  const token = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN
  return url && token ? { url: url.replace(/\/+$/, ''), token } : null
}

async function incrRedis(cfg, key) {
  const r = await fetch(`${cfg.url}/pipeline`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${cfg.token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify([
      ['INCR', key],
      ['EXPIRE', key, WINDOW_SEC],
    ]),
    signal: AbortSignal.timeout(2000),
  })
  if (!r.ok) throw new Error(`Redis respondió ${r.status}`)
  const out = await r.json()
  const count = Number(out?.[0]?.result)
  if (!Number.isFinite(count)) throw new Error('Respuesta de Redis inválida')
  return count
}

function incrMemory(key, now) {
  if (memory.size > 2000) for (const [k, v] of memory) if (v.resetAt <= now) memory.delete(k)
  let e = memory.get(key)
  if (!e || e.resetAt <= now) {
    e = { count: 0, resetAt: now + WINDOW_SEC * 1000 }
    memory.set(key, e)
  }
  e.count += 1
  return e.count
}

/** @returns {Promise<{ok: boolean, limit: number, remaining: number, retryAfter: number}>} */
export async function checkRateLimit(userId, bucket, now = Date.now()) {
  const limit = LIMITS[bucket] ?? LIMITS.ai
  const windowIdx = Math.floor(now / 1000 / WINDOW_SEC)
  const key = `rl:${bucket}:${userId}:${windowIdx}`

  let count
  const cfg = redisConfig()
  if (cfg) {
    try {
      count = await incrRedis(cfg, key)
    } catch (err) {
      console.error('[rateLimit] Redis no disponible, uso memoria:', err.message)
    }
  }
  if (count === undefined) count = incrMemory(key, now)

  const retryAfter = (windowIdx + 1) * WINDOW_SEC - Math.floor(now / 1000)
  return { ok: count <= limit, limit, remaining: Math.max(0, limit - count), retryAfter }
}

export const _clearRateLimitMemory = () => memory.clear()

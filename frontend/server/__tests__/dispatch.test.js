import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest'
import { dispatch } from '../dispatch.js'
import { _clearAuthCache } from '../lib/auth.js'
import { _clearRateLimitMemory, LIMITS } from '../lib/rateLimit.js'
import { mockReq, mockRes, stubSupabase } from './helpers.js'

const post = (url, body, user = 'u1', headers = {}) =>
  mockReq({ method: 'POST', url, body, headers: { authorization: `Bearer tok-${user}`, ...headers } })
const get = (url, user = 'u1') => mockReq({ method: 'GET', url, headers: { authorization: `Bearer tok-${user}` } })

beforeEach(() => {
  _clearAuthCache()
  _clearRateLimitMemory()
  stubSupabase()
  vi.spyOn(console, 'error').mockImplementation(() => {})
})
afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('enrutado', () => {
  it('404 para rutas inexistentes (sin pedir auth)', async () => {
    const res = mockRes()
    await dispatch(mockReq({ url: '/api/nope' }), res)
    expect(res.statusCode).toBe(404)
  })

  it('405 con Allow cuando el método no corresponde', async () => {
    const res = mockRes()
    await dispatch(mockReq({ method: 'GET', url: '/api/exegesis' }), res)
    expect(res.statusCode).toBe(405)
    expect(res.headers.allow).toBe('POST')
  })

  it('ignora query string y barra final', async () => {
    const res = mockRes()
    await dispatch(get('/api/verse/?ref=zzz'), res)
    expect(res.statusCode).toBe(400) // llegó al handler: "Referencia inválida"
  })
})

describe('autenticación', () => {
  it('401 sin token', async () => {
    const res = mockRes()
    await dispatch(mockReq({ method: 'POST', url: '/api/exegesis', body: {} }), res)
    expect(res.statusCode).toBe(401)
    expect(res.headers['www-authenticate']).toBe('Bearer')
  })

  it('401 con token que Supabase rechaza', async () => {
    const res = mockRes()
    await dispatch(mockReq({ url: '/api/verse', headers: { authorization: 'Bearer basura' } }), res)
    expect(res.statusCode).toBe(401)
  })

  it('503 si Supabase Auth falla (no deja pasar)', async () => {
    stubSupabase({ status: 500 })
    const res = mockRes()
    await dispatch(get('/api/verse?ref=Jn 3:16'), res)
    expect(res.statusCode).toBe(503)
  })

  it('500 si el servidor no tiene config de Supabase (falla cerrado)', async () => {
    vi.stubEnv('VITE_SUPABASE_URL', '')
    vi.stubEnv('SUPABASE_URL', '')
    const res = mockRes()
    await dispatch(get('/api/verse?ref=Jn 3:16'), res)
    expect(res.statusCode).toBe(500)
    vi.unstubAllEnvs()
  })

  it('cachea la verificación del token (1 sola llamada a Supabase)', async () => {
    const f = stubSupabase()
    await dispatch(get('/api/verse?ref=zzz'), mockRes())
    await dispatch(get('/api/verse?ref=zzz'), mockRes())
    expect(f).toHaveBeenCalledTimes(1)
  })
})

describe('rate limit y tamaño', () => {
  it('429 al superar el tope del bucket, y es por usuario', async () => {
    for (let i = 0; i < LIMITS.heavy; i++) {
      const r = mockRes()
      await dispatch(post('/api/slide-image-download', {}, 'spammer'), r)
      expect(r.statusCode).toBe(400)
    }
    const blocked = mockRes()
    await dispatch(post('/api/slide-image-download', {}, 'spammer'), blocked)
    expect(blocked.statusCode).toBe(429)
    expect(Number(blocked.headers['retry-after'])).toBeGreaterThan(0)

    const other = mockRes()
    await dispatch(post('/api/slide-image-download', {}, 'otro'), other)
    expect(other.statusCode).toBe(400) // otro usuario no se ve afectado
  })

  it('413 si Content-Length supera el máximo de la ruta', async () => {
    const res = mockRes()
    await dispatch(post('/api/generate-palette', { bgHex: '000000' }, 'u1', { 'content-length': '999999' }), res)
    expect(res.statusCode).toBe(413)
  })

  it('400 si el body no es un objeto JSON', async () => {
    const res = mockRes()
    await dispatch(post('/api/generate-palette', 'texto'), res)
    expect(res.statusCode).toBe(400)
  })
})

describe('validaciones de handlers', () => {
  it('generate-palette rechaza hex inválido', async () => {
    const res = mockRes()
    await dispatch(post('/api/generate-palette', { bgHex: 'zzz' }), res)
    expect(res.statusCode).toBe(400)
  })

  it('verse no resuelve claves del prototipo como libro', async () => {
    const res = mockRes()
    await dispatch(get('/api/verse?ref=' + encodeURIComponent('constructor 1:1')), res)
    expect(res.statusCode).toBe(400)
    expect(res.body.error).toMatch(/Libro no reconocido/)
  })

  it('bible-chapter rechaza parámetros con caracteres raros', async () => {
    const res = mockRes()
    await dispatch(get('/api/bible/abc/GEN/1;x'), res)
    expect(res.statusCode).toBe(400)
  })

  it('transcribe rechaza audio gigante y mime inválido', async () => {
    const big = mockRes()
    await dispatch(post('/api/transcribe', { audioBase64: 'A'.repeat(4_000_001) }), big)
    expect(big.statusCode).toBe(413)

    const bad = mockRes()
    await dispatch(post('/api/transcribe', { audioBase64: 'AAAA', mimeType: 'text/html' }), bad)
    expect(bad.statusCode).toBe(400)
  })

  it('slide-image-download bloquea SSRF (hosts internos y Client-ID hacia terceros)', async () => {
    const internal = mockRes()
    await dispatch(post('/api/slide-image-download', { url: 'http://169.254.169.254/latest/meta-data' }), internal)
    expect(internal.statusCode).toBe(400)

    const leak = mockRes()
    await dispatch(
      post('/api/slide-image-download', {
        url: 'https://images.unsplash.com/photo-1',
        source: 'unsplash',
        downloadLocation: 'https://evil.example/collect',
      }),
      leak,
    )
    expect(leak.statusCode).toBe(400)
    expect(leak.body.error).toMatch(/downloadLocation/)
  })
})

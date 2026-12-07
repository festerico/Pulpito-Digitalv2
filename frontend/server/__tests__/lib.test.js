import { beforeEach, describe, expect, it } from 'vitest'
import { checkRateLimit, LIMITS, WINDOW_SEC, _clearRateLimitMemory } from '../lib/rateLimit.js'
import { extractToken } from '../lib/auth.js'
import { isAllowedDownloadLocation, isAllowedImageUrl } from '../lib/stockPhotos.js'
import { findRoute } from '../routes.js'

describe('rateLimit', () => {
  beforeEach(() => _clearRateLimitMemory())

  it('cuenta, bloquea al pasar el tope y se resetea en la ventana siguiente', async () => {
    const t0 = 1_800_000_000_000
    for (let i = 1; i <= LIMITS.heavy; i++) {
      const r = await checkRateLimit('u', 'heavy', t0)
      expect(r.ok).toBe(true)
      expect(r.remaining).toBe(LIMITS.heavy - i)
    }
    expect((await checkRateLimit('u', 'heavy', t0)).ok).toBe(false)
    expect((await checkRateLimit('u', 'heavy', t0 + WINDOW_SEC * 1000)).ok).toBe(true)
  })

  it('buckets independientes', async () => {
    for (let i = 0; i <= LIMITS.heavy; i++) await checkRateLimit('u', 'heavy')
    expect((await checkRateLimit('u', 'ai')).ok).toBe(true)
  })
})

describe('auth.extractToken', () => {
  it('lee Bearer y rechaza formatos raros', () => {
    expect(extractToken({ headers: { authorization: 'Bearer abc.def' } })).toBe('abc.def')
    expect(extractToken({ headers: { authorization: 'bearer abc' } })).toBe('abc')
    expect(extractToken({ headers: { authorization: 'Basic abc' } })).toBeNull()
    expect(extractToken({ headers: {} })).toBeNull()
  })
})

describe('allowlist de imágenes', () => {
  it('acepta solo CDN de Unsplash/Pexels por https', () => {
    expect(isAllowedImageUrl('https://images.unsplash.com/photo-1?w=1')).toBe(true)
    expect(isAllowedImageUrl('https://images.pexels.com/photos/1/a.jpeg')).toBe(true)
    expect(isAllowedImageUrl('http://images.unsplash.com/photo-1')).toBe(false)
    expect(isAllowedImageUrl('https://images.unsplash.com.evil.io/x')).toBe(false)
    expect(isAllowedImageUrl('https://user:pw@images.unsplash.com/x')).toBe(false)
    expect(isAllowedImageUrl('http://169.254.169.254/')).toBe(false)
    expect(isAllowedImageUrl('no es una url')).toBe(false)
  })

  it('downloadLocation solo hacia api.unsplash.com/photos/…', () => {
    expect(isAllowedDownloadLocation('https://api.unsplash.com/photos/abc/download?ixid=1')).toBe(true)
    expect(isAllowedDownloadLocation('https://api.unsplash.com/me')).toBe(false)
    expect(isAllowedDownloadLocation('https://evil.example/photos/abc')).toBe(false)
  })
})

describe('tabla de rutas', () => {
  it('buckets y tamaños por ruta; api.bible ya no está', () => {
    expect(findRoute('POST', '/api/exegesis').route.bucket).toBe('ai')
    expect(findRoute('POST', '/api/transcribe').route.bucket).toBe('heavy')
    expect(findRoute('POST', '/api/transcribe').route.maxBody).toBeGreaterThan(4_000_000)
    expect(findRoute('DELETE', '/api/exegesis')).toMatchObject({ route: null, allowed: ['POST'] })
    expect(findRoute('GET', '/api/verse')).toMatchObject({ route: null, allowed: [] })
  })
})

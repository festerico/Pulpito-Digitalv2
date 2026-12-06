import { vi } from 'vitest'

export function mockRes() {
  return {
    statusCode: 200,
    headers: {},
    body: undefined,
    headersSent: false,
    setHeader(k, v) {
      this.headers[k.toLowerCase()] = v
    },
    status(c) {
      this.statusCode = c
      return this
    },
    json(b) {
      this.body = b
      this.headersSent = true
      return this
    },
  }
}

export const mockReq = (o = {}) => ({ method: 'GET', url: '/api/verse', headers: {}, body: undefined, ...o })

/** Supabase falso: el token "tok-<id>" es válido y devuelve el usuario <id>. */
export function stubSupabase({ status = 200 } = {}) {
  const fn = vi.fn(async (url, opts = {}) => {
    const token = (opts.headers?.Authorization || '').replace('Bearer ', '')
    if (status !== 200) return { ok: false, status, json: async () => ({}) }
    if (!token.startsWith('tok-')) return { ok: false, status: 401, json: async () => ({}) }
    return { ok: true, status: 200, json: async () => ({ id: token.slice(4), email: 'x@y.z' }) }
  })
  vi.stubGlobal('fetch', fn)
  return fn
}

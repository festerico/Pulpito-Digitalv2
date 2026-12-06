import { beforeEach, describe, expect, it, vi } from 'vitest'

const create = vi.fn()
vi.mock('../lib/groq.js', () => ({ client: { chat: { completions: { create: (...a) => create(...a) } } } }))

const { default: exegesis } = await import('../handlers/exegesis.js')

async function* chunks(parts) {
  for (const p of parts) yield { choices: [{ delta: p }] }
}

function streamRes() {
  return {
    statusCode: 0,
    headers: {},
    written: [],
    ended: false,
    destroyed: false,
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
      return this
    },
    write(c) {
      this.headersSent = true
      this.written.push(c)
      return true
    },
    end() {
      this.ended = true
    },
    destroy() {
      this.destroyed = true
    },
  }
}

const req = (extra = {}) => ({
  body: { reference: 'Jn 3:16', text: 'Porque de tal manera', translation: 'RV1960', ...extra },
})

beforeEach(() => {
  create.mockReset()
  vi.spyOn(console, 'error').mockImplementation(() => {})
})

describe('POST /api/exegesis', () => {
  it('sin stream devuelve JSON como siempre', async () => {
    create.mockResolvedValue({ choices: [{ message: { content: 'Análisis completo' } }] })
    const res = streamRes()
    await exegesis(req(), res)
    expect(res.body).toEqual({ text: 'Análisis completo' })
    expect(create.mock.calls[0][0].stream).toBeUndefined()
  })

  it('con stream envía los tokens en orden y cierra', async () => {
    create.mockResolvedValue(chunks([{ content: 'Hola ' }, { content: 'mundo' }]))
    const res = streamRes()
    await exegesis(req({ stream: true }), res)
    expect(create.mock.calls[0][0].stream).toBe(true)
    expect(res.written.join('')).toBe('Hola mundo')
    expect(res.headers['content-type']).toMatch(/text\/plain/)
    expect(res.headers['cache-control']).toMatch(/no-transform/)
    expect(res.ended).toBe(true)
  })

  it('no filtra el razonamiento si hay contenido', async () => {
    create.mockResolvedValue(chunks([{ reasoning: 'pensando…' }, { content: 'Respuesta' }]))
    const res = streamRes()
    await exegesis(req({ stream: true }), res)
    expect(res.written.join('')).toBe('Respuesta')
  })

  it('usa el razonamiento si el modelo no devolvió contenido', async () => {
    create.mockResolvedValue(chunks([{ reasoning: 'todo acá' }]))
    const res = streamRes()
    await exegesis(req({ stream: true }), res)
    expect(res.written.join('')).toBe('todo acá')
  })

  it('stream vacío → 500 JSON (nada enviado todavía)', async () => {
    create.mockResolvedValue(chunks([]))
    const res = streamRes()
    await exegesis(req({ stream: true }), res)
    expect(res.statusCode).toBe(500)
    expect(res.written).toEqual([])
  })

  it('corte a mitad → destruye la conexión', async () => {
    async function* broken() {
      yield { choices: [{ delta: { content: 'parcial' } }] }
      throw new Error('upstream cayó')
    }
    create.mockResolvedValue(broken())
    const res = streamRes()
    await exegesis(req({ stream: true }), res)
    expect(res.written).toEqual(['parcial'])
    expect(res.destroyed).toBe(true)
    expect(res.ended).toBe(false)
  })
})

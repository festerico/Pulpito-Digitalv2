import { describe, it, expect, vi, beforeAll } from 'vitest'

let mod, client
beforeAll(async () => {
  vi.stubEnv('GROQ_API_KEY', 'test')
  vi.stubEnv('SUPABASE_URL', 'https://x.supabase.co')
  vi.stubEnv('SUPABASE_PUBLISHABLE_KEY', 'k')
  ;({ client } = await import('../lib/groq.js'))
  mod = await import('../handlers/library-search.js')
})

const res = () => ({ code: 200, status(c) { this.code = c; return this }, json(b) { this.body = b; return this } })
const req = (query, auth = 'Bearer a.b.c') => ({ body: { query }, headers: auth ? { authorization: auth } : {} })

const FILAS = [
  { id: 1, fuente_id: 'a', titulo: 'Teología sistemática', autor: 'Berkhof', pagina: 513, seccion: 'La justificación', extracto: 'La «justificación» es un acto judicial (Ro 3:24; 4:5) de Dios.' },
  { id: 2, fuente_id: 'b', titulo: 'Teología sistemática', autor: 'Grudem', pagina: 731, seccion: null, extracto: 'Dios declara «justo» al pecador, Gá 2:16.' },
]

function simular({ sintesis = true } = {}) {
  let n = 0
  vi.spyOn(client.chat.completions, 'create').mockImplementation(async () => {
    if (++n === 1) return { choices: [{ message: { content: JSON.stringify({ terminos: ['justificación', 'imputación', 'declarar justo'] }) } }] }
    if (!sintesis) throw Object.assign(new Error('rate'), { status: 429 })
    return { choices: [{ message: { content: JSON.stringify({ obras: [{ obra: 1, sintesis: 'Judicial (1.1).' }, { obra: 2, sintesis: 'Legal (2.1).' }], diferencias: null, nota: null }) } }] }
  })
  vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, json: async () => FILAS })))
}

describe('armarConsulta', () => {
  it('une con "or", entrecomilla frases y descarta duplicados y términos cortos', () => {
    expect(mod.armarConsulta(['justificación', 'pacto de obras', 'Justificación', 'ab', '"raro" -x']))
      .toBe('justificación or "pacto de obras" or "raro x"')
  })
})

describe('POST /api/library-search', () => {
  it('rechaza sin token y con tema muy corto', async () => {
    let r = res(); await mod.default(req('gracia', null), r); expect(r.code).toBe(401)
    r = res(); await mod.default(req('x'), r); expect(r.code).toBe(400)
  })

  it('agrupa por obra, sintetiza y saca los pasajes del texto del autor', async () => {
    simular()
    const r = res(); await mod.default(req('justificación'), r)
    expect(r.code).toBe(200)
    expect(r.body.obras).toHaveLength(2)
    expect(r.body.obras[0].sintesis).toContain('Judicial')
    expect(r.body.obras[0].fragmentos[0].refs).toEqual(['45.3.24', '45.4.5'])
    expect(r.body.obras[0].fragmentos[0].extracto).not.toMatch(/[«»]/)
  })

  it('si falla la síntesis (límite de Groq) devuelve igual los fragmentos con un aviso', async () => {
    simular({ sintesis: false })
    const r = res(); await mod.default(req('justificación'), r)
    expect(r.code).toBe(200)
    expect(r.body.obras).toHaveLength(2)
    expect(r.body.obras[0].sintesis).toBeUndefined()
    expect(r.body.aviso).toMatch(/límite/)
  })
})

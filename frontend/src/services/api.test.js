import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest'
import { runExegesis } from './api.js'

const enc = new TextEncoder()
const textStream = (parts) =>
  new ReadableStream({
    pull(c) {
      parts.length ? c.enqueue(enc.encode(parts.shift())) : c.close()
    },
  })
const brokenStream = (first) => {
  let n = 0
  return new ReadableStream({
    pull(c) {
      n++ === 0 ? c.enqueue(enc.encode(first)) : c.error(new Error('conexión cortada'))
    },
  })
}
const plain = (body) => new Response(body, { status: 200, headers: { 'content-type': 'text/plain; charset=utf-8' } })

let store, fetchMock
beforeEach(() => {
  store = new Map()
  vi.stubGlobal('localStorage', {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: (k) => store.delete(k),
  })
  fetchMock = vi.fn()
  vi.stubGlobal('fetch', fetchMock)
})
afterEach(() => vi.unstubAllGlobals())

describe('runExegesis', () => {
  it('entrega el texto acumulado a medida que llega y pide stream:true', async () => {
    fetchMock.mockResolvedValue(plain(textStream(['Hola ', 'mundo'])))
    const seen = []
    const out = await runExegesis('Jn 3:16', 'Porque…', 'RV1960', { onChunk: (t) => seen.push(t) })
    expect(out).toEqual({ text: 'Hola mundo' })
    expect(seen[0]).toBe('Hola ')
    expect(seen.at(-1)).toBe('Hola mundo')
    expect(JSON.parse(fetchMock.mock.calls[0][1].body).stream).toBe(true)
  })

  it('la segunda vez sale del caché (sin red) y fresh:true lo saltea', async () => {
    fetchMock.mockImplementation(async () => plain(textStream(['Resultado'])))
    await runExegesis('Jn 3:16', 'Porque…', 'RV1960')
    const cached = await runExegesis('Jn 3:16', 'Porque…', 'RV1960')
    expect(cached.text).toBe('Resultado')
    expect(fetchMock).toHaveBeenCalledTimes(1)

    await runExegesis('Jn 3:16', 'Porque…', 'RV1960', { fresh: true })
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })

  it('traducción distinta = entrada de caché distinta', async () => {
    fetchMock.mockImplementation(async () => plain(textStream(['x'])))
    await runExegesis('Jn 3:16', 'Porque…', 'RV1960')
    await runExegesis('Jn 3:16', 'Porque…', 'NVI')
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })

  it('si el stream se corta lanza error con .partial y NO cachea', async () => {
    fetchMock.mockResolvedValue(plain(brokenStream('parcial')))
    await expect(runExegesis('Jn 3:16', 'Porque…', 'RV1960')).rejects.toMatchObject({ partial: 'parcial' })
    expect(store.size).toBe(0)
  })

  it('acepta respuesta JSON clásica', async () => {
    fetchMock.mockResolvedValue(
      new Response(JSON.stringify({ text: 'desde JSON' }), { status: 200, headers: { 'content-type': 'application/json' } })
    )
    expect(await runExegesis('Jn 3:16', 'Porque…', 'RV1960')).toEqual({ text: 'desde JSON' })
  })

  it('error HTTP → lanza', async () => {
    fetchMock.mockResolvedValue(new Response('{}', { status: 500 }))
    await expect(runExegesis('Jn 3:16', 'Porque…', 'RV1960')).rejects.toThrow('Error en exégesis')
  })

  it('cuerpo vacío → lanza y no cachea', async () => {
    fetchMock.mockResolvedValue(plain(textStream([])))
    await expect(runExegesis('Jn 3:16', 'Porque…', 'RV1960')).rejects.toThrow()
    expect(store.size).toBe(0)
  })
})

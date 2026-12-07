import { beforeEach, describe, expect, it, vi } from 'vitest'

const create = vi.fn()
vi.mock('../lib/groq.js', () => ({ client: { chat: { completions: { create: (...a) => create(...a) } } } }))

const lib = await import('../lib/bibleText.js')
const { default: trivia } = await import('../handlers/trivia.js')

// Biblia mínima de prueba (texto real de Hechos 10:1-6, NBLA). Son 6 versículos: el pasaje elegido siempre es el capítulo entero.
const ACT10 = {
  1: 'Había en Cesarea un hombre llamado Cornelio, centurión de la compañía llamada la Italiana,',
  2: 'piadoso y temeroso de Dios con toda su casa, que daba muchas limosnas al pueblo y oraba a Dios continuamente.',
  3: 'Como a la hora novena del día vio claramente en una visión a un ángel de Dios que entraba y le decía: Cornelio.',
  4: 'Y mirándolo fijamente, y atemorizado, dijo: ¿Qué quieres, Señor? Y el ángel le dijo: Tus oraciones y limosnas han ascendido como memorial delante de Dios.',
  5: 'Ahora envía hombres a Jope y manda traer a un hombre llamado Simón, que también se llama Pedro.',
  6: 'Él se hospeda con un curtidor llamado Simón, cuya casa está junto al mar.',
}
const BIBLE = { ACT: { 10: ACT10 }, JHN: { 3: { 1: 'Pero había un hombre de los fariseos que se llamaba Nicodemo, un principal entre los judíos.', 2: 'Este vino a Jesús de noche y le dijo: Rabí, sabemos que has venido de Dios como maestro.', 3: 'Jesús respondió y le dijo: En verdad te digo que el que no nace de nuevo no puede ver el reino de Dios.', 4: 'Nicodemo le dijo: ¿Cómo puede un hombre nacer siendo ya viejo?', 5: 'Jesús respondió: En verdad te digo que el que no nace de agua y del Espíritu no puede entrar en el reino de Dios.' } } }

const gen = qs => ({ choices: [{ message: { content: JSON.stringify({ preguntas: qs }) } }] })
const ver = rs => ({ choices: [{ message: { content: JSON.stringify({ respuestas: rs }) } }] })

const good = {
  id: 1,
  pregunta: 'En Hechos 10, ¿cómo se llamaba el centurión de la compañía Italiana que vivía en Cesarea?',
  opciones: ['Cornelio', 'Julio', 'Simón', 'Tito'],
  correcta: 0,
  cita: 'Había en Cesarea un hombre llamado Cornelio, centurión de la compañía llamada la Italiana',
}
// El caso real: respuesta inventada, sin respaldo en el texto.
const invented = {
  id: 1,
  pregunta: '¿Cuántas personas acompañaron a Pedro en su primera visita a la casa de Cornelio?',
  opciones: ['Tres (dos siervos y Cipo)', 'Seis', 'Diez', 'Doce'],
  correcta: 0,
  cita: 'tres personas acompañaron a Pedro a la casa de Cornelio',
}

function mockRes() {
  return { statusCode: 200, body: null, status(c) { this.statusCode = c; return this }, json(b) { this.body = b; return this } }
}
const req = (body = {}) => ({ body: { tema: 'el libro de Hechos de los Apóstoles', cantidad: 1, ...body }, headers: {} })

beforeEach(() => {
  create.mockReset()
  lib.__setBibleForTests(BIBLE)
  vi.spyOn(console, 'error').mockImplementation(() => {})
})

describe('bibleText', () => {
  const p = lib.buildPassage(BIBLE, 'ACT', 10, 1, 6)

  it('normalize ignora tildes, mayúsculas y puntuación', () => {
    expect(lib.normalize('¿Qué quieres, Señor?')).toBe('que quieres senor')
  })

  it('locateQuote acepta citas textuales y calcula los versículos', () => {
    expect(lib.locateQuote(p, 'envía hombres a Jope y manda traer a un hombre llamado Simón')).toEqual({ from: 5, to: 5 })
    expect(lib.locateQuote(p, 'que daba muchas limosnas al pueblo y oraba a Dios continuamente. Como a la hora novena')).toEqual({ from: 2, to: 3 })
  })

  it('locateQuote rechaza citas inventadas o demasiado cortas', () => {
    expect(lib.locateQuote(p, 'tres personas acompañaron a Pedro')).toBeNull()
    expect(lib.locateQuote(p, 'Cornelio')).toBeNull()
  })

  it('blankMatchesPassage exige que el hueco, completado, exista en el texto', () => {
    const q = 'Había en Cesarea un hombre llamado ___, centurión de la compañía llamada la Italiana (Hechos 10:1)'
    expect(lib.blankMatchesPassage(p, q, 'Cornelio')).toBe(true)
    expect(lib.blankMatchesPassage(p, q, 'Julio')).toBe(false)
    expect(lib.blankMatchesPassage(p, 'dos ___ y ___', 'x')).toBe(false)
  })

  it('resolveBooks reconoce los temas de la interfaz', () => {
    expect(lib.resolveBooks('el libro de Hechos de los Apóstoles')).toEqual(['ACT'])
    expect(lib.resolveBooks('el Evangelio de Juan')).toEqual(['JHN'])
    expect(lib.resolveBooks('los cuatro Evangelios (Mateo, Marcos, Lucas, Juan)')).toEqual(['MAT', 'MRK', 'LUK', 'JHN'])
    expect(lib.resolveBooks('las cartas del apóstol Pablo')).toHaveLength(13)
    expect(lib.resolveBooks('')).toHaveLength(66)
    expect(lib.resolveBooks('Moisés')).toBeNull()
  })

  it('pickPassages usa capítulos distintos y respeta exclude', () => {
    const exclude = new Set(['ACT:10'])
    const out = lib.pickPassages(BIBLE, ['ACT', 'JHN'], 1, { exclude })
    expect(out[0].book).toBe('JHN')
  })

  it('shuffleOptions conserva cuál es la correcta', () => {
    const q = { opciones: ['a', 'b', 'c', 'd'], correcta: 2 }
    for (let i = 0; i < 20; i++) {
      const s = lib.shuffleOptions(q)
      expect(s.opciones[s.correcta]).toBe('c')
    }
  })

  it('carga el archivo real de la Biblia desde disco', async () => {
    lib.__setBibleForTests(null)
    const bible = await lib.loadBible({})
    expect(bible.ACT['10']['23']).toContain('hermanos de Jope')
  })
})

describe('POST /api/trivia', () => {
  it('descarta la pregunta inventada (cita que no está en el texto) y conserva la respaldada', async () => {
    create.mockResolvedValueOnce(gen([good, { ...invented, id: 1 }])).mockResolvedValueOnce(ver([{ id: 1, eleccion: 0 }]))
    const res = mockRes()
    await trivia(req(), res)
    expect(res.statusCode).toBe(200)
    expect(res.body.preguntas).toHaveLength(1)
    const q = res.body.preguntas[0]
    expect(q.opciones[q.correcta]).toBe('Cornelio')
    expect(q.referencia).toBe('Hechos 10:1')
    expect(q._p).toBeUndefined()
  })

  it('descarta lo que la verificación a ciegas no confirma', async () => {
    create
      .mockResolvedValueOnce(gen([good]))
      .mockResolvedValueOnce(ver([{ id: 1, eleccion: -1 }])) // el texto no permite afirmar la respuesta
      .mockResolvedValue(gen([])) // segunda ronda sin nada
    const res = mockRes()
    await trivia(req(), res)
    expect(res.statusCode).toBe(502)
    expect(res.body.error).toMatch(/verificadas/)
  })

  it('si solo hay preguntas inventadas, no devuelve ninguna', async () => {
    create.mockResolvedValue(gen([invented]))
    const res = mockRes()
    await trivia(req(), res)
    expect(res.statusCode).toBe(502)
    // nunca llegó a la verificación: el filtro mecánico las frenó antes
    expect(create.mock.calls.every(c => !String(c[0].messages[0].content).includes('lector cuidadoso'))).toBe(true)
  })

  it('el verificador no recibe cuál es la opción correcta', async () => {
    create.mockResolvedValueOnce(gen([good])).mockResolvedValueOnce(ver([{ id: 1, eleccion: 0 }]))
    await trivia(req(), mockRes())
    const verifyCall = create.mock.calls[1][0]
    expect(verifyCall.messages[1].content).not.toContain('correcta')
  })

  it('segunda ronda: completa lo que faltó', async () => {
    const second = { ...good, pregunta: 'En Hechos 10, ¿a qué ciudad envió el ángel a buscar a Simón Pedro?', opciones: ['Jope', 'Cesarea', 'Antioquía', 'Tiro'], correcta: 0, cita: 'envía hombres a Jope y manda traer a un hombre llamado Simón' }
    create
      .mockResolvedValueOnce(gen([good])).mockResolvedValueOnce(ver([{ id: 1, eleccion: 0 }]))
      .mockResolvedValueOnce(gen([second])).mockResolvedValueOnce(ver([{ id: 1, eleccion: 0 }]))
    const res = mockRes()
    await trivia(req({ cantidad: 2 }), res)
    expect(res.body.preguntas).toHaveLength(2)
  })

  it('descarta preguntas ya vistas hoy', async () => {
    create.mockResolvedValue(gen([good]))
    const res = mockRes()
    await trivia(req({ seenNote: `NO repetir: ${good.pregunta.toLowerCase()}` }), res)
    expect(res.statusCode).toBe(502)
  })

  it('modo versículo: valida el hueco contra el texto', async () => {
    const v = { id: 1, pregunta: 'Había en Cesarea un hombre llamado ___, centurión de la compañía llamada la Italiana (Hechos 10:1)', opciones: ['Cornelio', 'Julio', 'Simón', 'Tito'], correcta: 0, cita: 'Había en Cesarea un hombre llamado Cornelio, centurión de la compañía llamada la Italiana' }
    const bad = { ...v, correcta: 1 } // hueco completado con "Julio": no existe en el texto
    create.mockResolvedValueOnce(gen([bad, v])).mockResolvedValueOnce(ver([{ id: 1, eleccion: 0 }]))
    const res = mockRes()
    await trivia(req({ modo: 'versiculo', cantidad: 1 }), res)
    expect(res.body.preguntas).toHaveLength(1)
    expect(res.body.preguntas[0].pregunta).toContain('___')
  })

  it('si un grupo falla o se corta por tiempo, devuelve lo que sí se verificó', async () => {
    // Con 10 preguntas se generan 2 grupos en paralelo; el primero revienta.
    let gens = 0
    create.mockImplementation(async args => {
      if (String(args.messages[0].content).includes('lector cuidadoso')) return ver([{ id: 1, eleccion: 0 }])
      gens++
      if (gens === 1) throw new Error('timeout')
      return gen([good])
    })
    const res = mockRes()
    await trivia(req({ cantidad: 10 }), res)
    expect(res.statusCode).toBe(200)
    expect(res.body.preguntas.length).toBeGreaterThanOrEqual(1)
  })

  it('cada llamada a la IA lleva su propio timeout (no depende del corte de Vercel)', async () => {
    create.mockResolvedValueOnce(gen([good])).mockResolvedValueOnce(ver([{ id: 1, eleccion: 0 }]))
    await trivia(req(), mockRes())
    for (const call of create.mock.calls) expect(call[1].timeout).toBeLessThanOrEqual(24_000)
  })
})

import { describe, expect, it } from 'vitest'
import { checkCitation, extractCitations, verifyCitations } from './confessionCitations.js'

const wcf = [
  {
    id: '3.1',
    chapter: '3',
    chapterTitle: 'Del decreto eterno de Dios',
    section: '1',
    content: 'Dios decretó desde la eternidad, por el sabio y santo consejo de su propia voluntad…',
  },
  {
    id: '3.2',
    chapter: '3',
    chapterTitle: 'Del decreto eterno de Dios',
    section: '2',
    content: 'Aunque Dios conoce todo…',
  },
  {
    id: '8.5',
    chapter: '8',
    chapterTitle: 'De Cristo el Mediador',
    section: '5',
    content: 'El Señor Jesús, por su perfecta obediencia y el sacrificio de sí mismo…',
  },
]
const docs = {
  westminster: wcf,
  heidelberg: [
    { number: 1, question: '¿Cuál es tu único consuelo?', answer: 'Que soy de mi fiel Salvador Jesucristo' },
  ],
  westminster_larger: [{ number: 1, question: '¿Cuál es el fin principal del hombre?', answer: 'Glorificar a Dios' }],
  belgic: [{ id: '37', title: 'El juicio final', content: 'Creemos que, cuando llegue el tiempo…' }],
  dort: [{ id: '1.A7', chapter: '1', section: 'A7', content: 'La elección es el inmutable propósito de Dios…' }],
}
const load = async (s) => docs[s]

describe('extractCitations', () => {
  it('reconoce los formatos habituales', () => {
    const t =
      'Según la Confesión de Westminster 8.5, el Catecismo de Heidelberg, pregunta 1, la Confesión Belga (art. 37), Cánones de Dort 1.7 y CFW cap. 3, sec. 2.'
    expect(extractCitations(t).map((c) => c.display)).toEqual([
      'Confesión de Westminster 8.5',
      'Catecismo de Heidelberg, P. 1',
      'Confesión Belga, art. 37',
      'Cánones de Dort 1.7',
      'Confesión de Westminster 3.2',
    ])
  })

  it('capítulo solo, Domingos y catecismos Mayor/Menor', () => {
    const t =
      'Confesión de Fe de Westminster, cap. 8; Heidelberg, Domingo 1; Catecismo Mayor de Westminster P. 1; Catecismo Menor, pregunta 1.'
    const c = extractCitations(t)
    expect(c.map((x) => x.ref)).toEqual(['cap8', 'LD1', '1', '1'])
    expect(c.map((x) => x.slug)).toEqual(['westminster', 'heidelberg', 'westminster_larger', 'westminster_shorter'])
  })

  it('no inventa citas: años, nombres sin localizador y duplicados', () => {
    expect(
      extractCitations(
        'La Confesión de Westminster de 1646 y el sínodo de Dort fueron clave. Heidelberg es una ciudad.',
      ),
    ).toEqual([])
    expect(extractCitations('CFW 8.5 … y de nuevo CFW 8.5')).toHaveLength(1)
    expect(extractCitations('')).toEqual([])
  })
})

describe('checkCitation / verifyCitations', () => {
  it('confirma lo que existe y muestra el texto real', async () => {
    const r = await verifyCitations('Confesión de Westminster 8.5 y Dort 1.7 y Heidelberg P. 1', load)
    expect(r.map((x) => x.status)).toEqual(['ok', 'ok', 'ok'])
    expect(r[0].excerpt).toMatch(/perfecta obediencia/)
  })

  it('detecta referencias inexistentes con el motivo', async () => {
    const r = await verifyCitations(
      'CFW 8.9, CFW cap. 40, Confesión Belga art. 99, Heidelberg pregunta 200, Dort 1.99',
      load,
    )
    expect(r.map((x) => x.status)).toEqual(['missing', 'missing', 'missing', 'missing', 'missing'])
    expect(r[0].note).toMatch(/tiene 1 sección, no 9/)
    expect(r[1].note).toMatch(/tiene 2/)
  })

  it('lo que no se puede contrastar queda como no verificable (no como correcto)', async () => {
    const r = await verifyCitations('Catecismo Menor, P. 1 y Heidelberg, Domingo 3', load)
    expect(r.map((x) => x.status)).toEqual(['unverifiable', 'unverifiable'])
  })

  it('si fallan los datos locales no afirma nada', () => {
    expect(checkCitation(extractCitations('CFW 8.5')[0], null).status).toBe('unverifiable')
  })
})

import { beforeEach, describe, expect, it } from 'vitest'
import { clearReadMarks, getReadMarks, setReadMarks, textFingerprint } from './readMarks.js'

beforeEach(() => clearReadMarks())

describe('readMarks', () => {
  const fp = textFingerprint('Hola mundo')

  it('sin marcas devuelve vacío', () => {
    expect(getReadMarks('s1', fp)).toEqual({ notes: [], wordHighlights: {} })
  })

  it('conserva notas y resaltados entre aperturas del mismo sermón', () => {
    setReadMarks('s1', fp, { notes: [{ id: 1, text: 'n' }], wordHighlights: { w0: 'hl-yellow' } })
    expect(getReadMarks('s1', fp)).toEqual({ notes: [{ id: 1, text: 'n' }], wordHighlights: { w0: 'hl-yellow' } })
  })

  it('no mezcla sermones distintos', () => {
    setReadMarks('s1', fp, { notes: [{ id: 1 }], wordHighlights: {} })
    expect(getReadMarks('s2', fp).notes).toEqual([])
  })

  it('descarta resaltados (no notas) si el texto cambió', () => {
    setReadMarks('s1', fp, { notes: [{ id: 1 }], wordHighlights: { w0: 'hl-red' } })
    const r = getReadMarks('s1', textFingerprint('Hola mundo cruel'))
    expect(r.wordHighlights).toEqual({})
    expect(r.notes).toEqual([{ id: 1 }])
  })

  it('clearReadMarks borra todo', () => {
    setReadMarks('s1', fp, { notes: [{ id: 1 }], wordHighlights: {} })
    clearReadMarks()
    expect(getReadMarks('s1', fp).notes).toEqual([])
  })
})

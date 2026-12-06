import { describe, expect, it } from 'vitest'
import { countWords, extractStructuredText, extractTextFromNode, VERSE_REF_REGEX } from './SermonUtils.js'

describe('countWords', () => {
  it('cuenta palabras e ignora espacios múltiples', () => {
    expect(countWords('  la   gracia  de Dios ')).toBe(4)
    expect(countWords('')).toBe(0)
    expect(countWords('   ')).toBe(0)
  })
})

describe('extractTextFromNode / extractStructuredText', () => {
  const doc = {
    type: 'doc',
    content: [
      { type: 'heading', attrs: { level: 2 }, content: [{ type: 'text', text: 'Introducción' }] },
      { type: 'paragraph', content: [{ type: 'text', text: 'Texto ' }, { type: 'text', text: 'plano' }] },
      { type: 'bulletList', content: [{ type: 'listItem', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Punto 1' }] }] }] },
    ],
  }

  it('junta nodos de texto', () => {
    expect(extractTextFromNode(doc.content[1])).toBe('Texto plano')
    expect(extractTextFromNode(null)).toBe('')
  })

  it('conserva la estructura (títulos y listas) en texto', () => {
    expect(extractStructuredText(doc)).toBe('## Introducción\n\nTexto plano\n\n- Punto 1')
    expect(extractStructuredText({})).toBe('')
  })
})

describe('VERSE_REF_REGEX', () => {
  it('detecta referencias al final del texto', () => {
    expect(VERSE_REF_REGEX.test('como dice Juan 3:16')).toBe(true)
    expect(VERSE_REF_REGEX.test('ver 1 Corintios 13:4-7')).toBe(true)
    expect(VERSE_REF_REGEX.test('sin referencia acá')).toBe(false)
  })
})

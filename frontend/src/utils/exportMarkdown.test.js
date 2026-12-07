import { describe, expect, it } from 'vitest'
import { docTitle, docToMarkdown, slugify } from './exportMarkdown.js'

const t = (text, marks) => ({ type: 'text', text, ...(marks ? { marks: marks.map((type) => ({ type })) } : {}) })
const doc = {
  type: 'doc',
  content: [
    { type: 'heading', attrs: { level: 1 }, content: [t('Gracia soberana')] },
    {
      type: 'paragraph',
      content: [t('Texto base: '), t('Efesios 2:8', ['bold']), t(' y '), t('más', ['italic', 'bold'])],
    },
    { type: 'heading', attrs: { level: 2 }, content: [t('1. Introducción')] },
    {
      type: 'bulletList',
      content: [
        {
          type: 'listItem',
          content: [
            { type: 'paragraph', content: [t('Primero')] },
            {
              type: 'bulletList',
              content: [{ type: 'listItem', content: [{ type: 'paragraph', content: [t('anidado')] }] }],
            },
          ],
        },
        { type: 'listItem', content: [{ type: 'paragraph', content: [t('Segundo')] }] },
      ],
    },
    {
      type: 'orderedList',
      attrs: { start: 1 },
      content: [
        { type: 'listItem', content: [{ type: 'paragraph', content: [t('Uno')] }] },
        { type: 'listItem', content: [{ type: 'paragraph', content: [t('Dos')] }] },
      ],
    },
    {
      type: 'blockquote',
      content: [
        {
          type: 'paragraph',
          content: [t('Porque por gracia sois salvos'), { type: 'hardBreak' }, t('Efesios 2:8', ['bold'])],
        },
      ],
    },
    { type: 'paragraph' },
  ],
}

describe('docToMarkdown', () => {
  const md = docToMarkdown(doc)
  it('títulos y párrafos con marcas', () => {
    expect(md).toContain('# Gracia soberana')
    expect(md).toContain('Texto base: **Efesios 2:8** y ***más***')
    expect(md).toContain('## 1. Introducción')
  })
  it('listas anidadas y numeradas', () => {
    expect(md).toContain('- Primero\n  - anidado\n- Segundo')
    expect(md).toContain('1. Uno\n2. Dos')
  })
  it('citas en bloque con salto de línea', () => {
    expect(md).toContain('> Porque por gracia sois salvos')
    expect(md).toContain('> **Efesios 2:8**')
  })
  it('sin líneas vacías de más y vacío → cadena vacía', () => {
    expect(md).not.toMatch(/\n{3,}/)
    expect(docToMarkdown({ type: 'doc', content: [] })).toBe('')
  })
})

describe('docTitle / slugify', () => {
  it('toma el primer título y arma un nombre de archivo seguro', () => {
    expect(docTitle(doc)).toBe('Gracia soberana')
    expect(slugify('¿Quién es Cristo? — Colosenses 1:15-20')).toBe('quien-es-cristo-colosenses-1-15-20')
    expect(slugify('')).toBe('sermon')
  })
})

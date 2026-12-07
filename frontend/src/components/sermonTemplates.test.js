import { describe, expect, it } from 'vitest'
import { SERMON_TEMPLATES } from './sermonTemplates.js'

describe('SERMON_TEMPLATES', () => {
  it('ids únicos y documentos TipTap válidos', () => {
    expect(new Set(SERMON_TEMPLATES.map((x) => x.id)).size).toBe(SERMON_TEMPLATES.length)
    for (const tpl of SERMON_TEMPLATES) {
      expect(tpl.label && tpl.description).toBeTruthy()
      expect(tpl.doc.type).toBe('doc')
      expect(tpl.doc.content[0]).toMatchObject({ type: 'heading', attrs: { level: 1 } })
      for (const n of tpl.doc.content) expect(['heading', 'paragraph']).toContain(n.type)
    }
  })
  it('la plantilla básica es la que ya usaba la app', () => {
    expect(SERMON_TEMPLATES[0].id).toBe('basico')
  })
})

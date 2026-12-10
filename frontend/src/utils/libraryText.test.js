import { describe, it, expect } from 'vitest'
import { agruparRefs, citaHtml, resumenHtml, partirResaltado } from './libraryText'

describe('agruparRefs', () => {
  it('une versículos seguidos, ordena y descarta códigos inválidos', () => {
    const r = agruparRefs(['45.3.26', '45.3.24', '45.3.25', '45.4.5', '45.3.24', '1.1', '99.1.1', '48.2.16'])
    expect(r.map(x => x.label)).toEqual(['Romanos 3:24–26', 'Romanos 4:5', 'Gálatas 2:16'])
    expect(r[0]).toMatchObject({ usfm: 'ROM', chapter: 3, verse: 24 })
  })
})

describe('citaHtml', () => {
  it('escapa HTML y agrega autor, obra y página', () => {
    const h = citaHtml({ texto: 'Dios <declara> justo\n\nal pecador & más', autor: 'Berkhof', titulo: 'Teología sistemática', pagina: 513 })
    expect(h).toContain('&lt;declara&gt;')
    expect(h).toContain('&amp;')
    expect(h).not.toContain('<declara>')
    expect(h).toContain('— Berkhof, Teología sistemática, p. 513')
  })
})

describe('resumenHtml', () => {
  it('rotula la síntesis como generada por IA y lista las páginas sin repetir', () => {
    const h = resumenHtml({ tema: 'justificación', obras: [{ autor: 'Berkhof', titulo: 'TS', sintesis: 'Es judicial (1.1).', fragmentos: [{ pagina: 513 }, { pagina: 514 }, { pagina: 513 }] }] })
    expect(h).toContain('generada por IA')
    expect(h).toContain('(p. 513, 514)')
  })
  it('devuelve vacío si no hay síntesis que insertar', () => {
    expect(resumenHtml({ tema: 'x', obras: [{ fragmentos: [] }] })).toBe('')
  })
})

describe('partirResaltado', () => {
  it('separa las marcas «así» del resto', () => {
    expect(partirResaltado('La «justificación» es')).toEqual([
      { marca: false, texto: 'La ' }, { marca: true, texto: 'justificación' }, { marca: false, texto: ' es' },
    ])
  })
})

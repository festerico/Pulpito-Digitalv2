import { describe, it, expect } from 'vitest'
import { agruparRefs, citaHtml, resumenHtml, partirResaltado, fragmentoAlrededor, rangosDeReferencia, segmentarParrafo } from './libraryText'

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

describe('fragmentoAlrededor', () => {
  const relleno = 'La doctrina de la Trinidad ocupa un lugar central en la fe cristiana. '.repeat(12)
  const pagina = `${relleno}Cristología: el Verbo era Dios, y en él estaba la vida (Jn 1:4), que es la luz de los hombres. Así lo enseña la Escritura. ${relleno}`

  it('recorta alrededor de la cita, la marca y arranca en una oración completa', () => {
    const f = fragmentoAlrededor(pagina, '43.1.4')
    expect(f.texto.length).toBeLessThan(pagina.length / 2)
    expect(f.texto.slice(f.marca[0], f.marca[1])).toBe('Jn 1:4')
    expect(f.antes).toBe(true)
    expect(f.despues).toBe(true)
    expect(/^[A-ZÁÉÍÓÚÑ]/.test(f.texto)).toBe(true)          // empieza en mayúscula, no a mitad de palabra
    expect(f.texto).toContain('Cristología')                   // conserva las tildes del original
  })

  it('con un texto corto no corta nada', () => {
    const f = fragmentoAlrededor('Dice Jn 1:4 que hay vida.', '43.1.4')
    expect(f).toMatchObject({ texto: 'Dice Jn 1:4 que hay vida.', antes: false, despues: false })
    expect(f.texto.slice(...f.marca)).toBe('Jn 1:4')
  })

  it('si la cita no está, muestra el comienzo como antes', () => {
    const f = fragmentoAlrededor(pagina, '45.3.24')
    expect(f.marca).toBeNull()
    expect(f.antes).toBe(false)
    expect(pagina.startsWith(f.texto)).toBe(true)
  })

  it('con el capítulo como objetivo encuentra cualquier cita de ese capítulo', () => {
    const f = fragmentoAlrededor('Ver Jn 1:14 y Jn 3:16.', '43.1')
    expect(f.texto.slice(...f.marca)).toBe('Jn 1:14')
  })
})

describe('rangosDeReferencia / segmentarParrafo', () => {
  const texto = 'Primero Jn 1:4 y luego, en otro lugar, Jn 1:4 otra vez.\n\nSegundo párrafo con Jn 1:4.'
  it('ubica todas las citas y las reparte por párrafo', () => {
    const rangos = rangosDeReferencia(texto, '43.1.4')
    expect(rangos).toHaveLength(3)
    const [p1, p2] = texto.split('\n\n')
    expect(segmentarParrafo(p1, 0, rangos).filter(g => g.marca).map(g => g.texto)).toEqual(['Jn 1:4', 'Jn 1:4'])
    expect(segmentarParrafo(p2, p1.length + 2, rangos).filter(g => g.marca).map(g => g.texto)).toEqual(['Jn 1:4'])
    expect(segmentarParrafo(p1, 0, rangos).map(g => g.texto).join('')).toBe(p1)   // no se pierde ni se duplica texto
  })
  it('sin citas devuelve el párrafo entero', () => {
    expect(segmentarParrafo('hola', 0, [])).toEqual([{ texto: 'hola', marca: false }])
  })
})

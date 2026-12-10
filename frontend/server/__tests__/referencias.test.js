import { describe, it, expect } from 'vitest'
import { extraerReferencias, buscarReferencias } from '../lib/referencias.js'

const versos = t => extraerReferencias(t).filter(c => c.split('.').length === 3)

describe('extraerReferencias', () => {
  it.each([
    ['Como dice Jn 1:4, la vida es luz', ['43.1.4']],
    ['Juan 3,16', ['43.3.16']],
    ['Jn 1.4', ['43.1.4']],
    ['ver 1 Juan 4:8 y 2 Pe. 1:21', ['62.4.8', '61.1.21']],
    ['I Timoteo 3:16', ['54.3.16']],
    ['Judas 3', ['65.1.3']],
    ['Efesios 2:8, 9, 10', ['49.2.8', '49.2.9', '49.2.10']],
    ['Ro 3:23, 2 Co 5:21', ['45.3.23', '47.5.21']],
    ['Romanos 8:28-30; 9:1', ['45.8.28', '45.8.29', '45.8.30', '45.9.1']],
    ['Cantar de los Cantares 2:4', ['22.2.4']],
    ['Primero Jn 1:4, luego otra cosa', ['43.1.4']],
    ['Segunda de Pedro 1:21 y Primera de Juan 4:8', ['61.1.21', '62.4.8']],
  ])('%s', (texto, esperado) => expect(versos(texto)).toEqual(esperado))

  it.each([
    'os digo que 3 hombres', 'los hechos 2 veces', 'Juan 25', 'Salmo 23 es breve', 'Primera de Corintios 13',
  ])('no confunde texto común con una cita: %s', texto => expect(versos(texto)).toEqual([]))

  it('acepta solo capítulo con nombre completo y mayúscula', () => {
    expect(extraerReferencias('Salmo 23')).toEqual(['19.23'])
    expect(extraerReferencias('Los Hechos 2 narran')).toEqual(['44.2'])
  })
})

describe('buscarReferencias (posiciones)', () => {
  it('devuelve dónde empieza y termina cada cita, también con tildes en el texto', () => {
    const t = 'Cristología: lo enseña Ro 8:28-30; 9:1 y más. Véase Jn 1:4.'
    expect(buscarReferencias(t).map(r => t.slice(r.inicio, r.fin))).toEqual(['Ro 8:28-30; 9:1', 'Jn 1:4'])
  })
})

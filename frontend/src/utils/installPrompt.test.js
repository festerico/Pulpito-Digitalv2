import { describe, it, expect } from 'vitest'
import { descartadoRecientemente } from './installPrompt'

const DIA = 24 * 60 * 60 * 1000
const ahora = 1_800_000_000_000

describe('descartadoRecientemente', () => {
  it('true si se descartó hace menos de 30 días', () => {
    expect(descartadoRecientemente(String(ahora - 5 * DIA), ahora)).toBe(true)
  })
  it('false si pasaron 30 días o más', () => {
    expect(descartadoRecientemente(String(ahora - 31 * DIA), ahora)).toBe(false)
  })
  it('false si nunca se guardó nada o el valor es basura', () => {
    expect(descartadoRecientemente(null, ahora)).toBe(false)
    expect(descartadoRecientemente('', ahora)).toBe(false)
    expect(descartadoRecientemente('abc', ahora)).toBe(false)
  })
})

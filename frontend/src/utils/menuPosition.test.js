import { describe, it, expect } from 'vitest'
import { posicionMenu } from './menuPosition'

const base = { ancho: 210, alto: 420, anchoVentana: 800, altoVentana: 700, margen: 8 }

describe('posicionMenu', () => {
  it('si entra hacia abajo, queda donde se hizo clic', () => {
    expect(posicionMenu({ ...base, x: 100, y: 100 })).toEqual({ left: 100, top: 100 })
  })
  it('si no entra hacia abajo pero sí hacia arriba, se abre hacia arriba', () => {
    expect(posicionMenu({ ...base, x: 100, y: 600 })).toEqual({ left: 100, top: 180 })
  })
  it('si no entra ni arriba ni abajo, se pega al borde inferior', () => {
    expect(posicionMenu({ ...base, x: 100, y: 300, altoVentana: 500 })).toEqual({ left: 100, top: 72 })
  })
  it('si es más alto que la pantalla, arranca en el margen superior', () => {
    expect(posicionMenu({ ...base, x: 100, y: 300, altoVentana: 300 }).top).toBe(8)
  })
  it('no se sale por la derecha ni por la izquierda', () => {
    expect(posicionMenu({ ...base, x: 790, y: 100 }).left).toBe(800 - 210 - 8)
    expect(posicionMenu({ ...base, x: -20, y: 100 }).left).toBe(8)
  })
})

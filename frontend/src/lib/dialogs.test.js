import { afterEach, describe, expect, it, vi } from 'vitest'
import { confirmDialog, notify, dismissNotification, subscribe } from './dialogs.js'

afterEach(() => vi.unstubAllGlobals())

describe('dialogs', () => {
  it('confirmDialog sin host cae a window.confirm', async () => {
    vi.stubGlobal('window', { confirm: vi.fn(() => true) })
    expect(await confirmDialog('¿Seguro?')).toBe(true)
    expect(window.confirm).toHaveBeenCalledWith('¿Seguro?')
  })

  it('con host, la promesa resuelve con lo que decida el usuario', async () => {
    const events = []
    const off = subscribe((e) => events.push(e))
    const p = confirmDialog('¿Borrar?', { danger: true, confirmLabel: 'Borrar' })
    expect(events[0]).toMatchObject({ type: 'confirm', message: '¿Borrar?', danger: true, confirmLabel: 'Borrar' })
    events[0].resolve(false)
    expect(await p).toBe(false)
    off()
  })

  it('notify emite un toast y dismiss lo retira por id', () => {
    const events = []
    const off = subscribe((e) => events.push(e))
    const id = notify('Hola', { type: 'error', duration: 0, action: { label: 'Ok', onClick() {} } })
    dismissNotification(id)
    expect(events[0]).toMatchObject({ type: 'toast', id, kind: 'error', duration: 0 })
    expect(events[1]).toEqual({ type: 'dismiss', id })
    off()
  })

  it('notify sin host no rompe', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    expect(() => notify('x')).not.toThrow()
  })
})

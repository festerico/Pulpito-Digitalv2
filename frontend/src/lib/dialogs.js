// Diálogos y avisos propios, usables desde cualquier lado (componentes o utils):
//
//   if (!(await confirmDialog('¿Borrar?', { danger: true, confirmLabel: 'Borrar' }))) return
//   notify('Seleccioná un versículo primero')
//   notify('Hay una versión nueva', { duration: 0, action: { label: 'Actualizar', onClick } })
//
// Los renderiza <DialogHost /> (montado una sola vez en main.jsx). Si no hay host
// (tests, SSR) caen a window.confirm / console.warn.

const listeners = new Set()
let seq = 0

export function subscribe(fn) {
  listeners.add(fn)
  return () => listeners.delete(fn)
}

function emit(evt) {
  if (listeners.size === 0) return false
  listeners.forEach((fn) => fn(evt))
  return true
}

/** @returns {Promise<boolean>} true si el usuario confirmó */
export function confirmDialog(message, { confirmLabel = 'Aceptar', cancelLabel = 'Cancelar', danger = false } = {}) {
  return new Promise((resolve) => {
    const handled = emit({ type: 'confirm', id: ++seq, message, confirmLabel, cancelLabel, danger, resolve })
    if (!handled) resolve(typeof window !== 'undefined' && typeof window.confirm === 'function' ? window.confirm(message) : false)
  })
}

/**
 * @param {{ type?: 'info'|'error'|'success', duration?: number, action?: { label: string, onClick: () => void } }} [opts]
 *   duration 0 = no se cierra sola
 * @returns {number} id (para dismissNotification)
 */
export function notify(message, { type = 'info', duration = 4500, action } = {}) {
  const id = ++seq
  if (!emit({ type: 'toast', id, message, kind: type, duration, action })) console.warn('[notify]', message)
  return id
}

export function dismissNotification(id) {
  emit({ type: 'dismiss', id })
}

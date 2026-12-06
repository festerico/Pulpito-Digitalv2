import { useEffect, useRef } from 'react'

const FOCUSABLE =
  'a[href],button:not([disabled]),textarea:not([disabled]),input:not([disabled]):not([type="hidden"]),select:not([disabled]),[tabindex]:not([tabindex="-1"])'

/**
 * Accesibilidad de modales: role + aria-modal, foco adentro, Tab que no se escapa,
 * Escape para cerrar y devolución del foco al elemento que abrió el modal.
 * Se pega con `ref` al contenedor del modal (no al overlay):
 *
 *   const dialogRef = useDialog({ onClose, label: 'Ayuda' })
 *   <div className="overlay" onClick={onClose}><div ref={dialogRef}>…</div></div>
 */
export function useDialog({ onClose, label, role = 'dialog' } = {}) {
  const ref = useRef(null)
  const closeRef = useRef(onClose)
  useEffect(() => {
    closeRef.current = onClose
  })

  useEffect(() => {
    const el = ref.current
    if (!el) return
    const previous = document.activeElement

    el.setAttribute('role', role)
    el.setAttribute('aria-modal', 'true')
    if (label) el.setAttribute('aria-label', label)
    if (!el.hasAttribute('tabindex')) el.setAttribute('tabindex', '-1')
    if (!el.contains(document.activeElement)) el.focus({ preventScroll: true })

    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.stopPropagation()
        closeRef.current?.()
        return
      }
      if (e.key !== 'Tab') return
      const items = [...el.querySelectorAll(FOCUSABLE)].filter((n) => n.offsetParent !== null)
      if (items.length === 0) return e.preventDefault()
      const first = items[0]
      const last = items[items.length - 1]
      const active = document.activeElement
      if (e.shiftKey && (active === first || active === el)) {
        e.preventDefault()
        last.focus()
      } else if (!e.shiftKey && active === last) {
        e.preventDefault()
        first.focus()
      }
    }
    el.addEventListener('keydown', onKeyDown)
    return () => {
      el.removeEventListener('keydown', onKeyDown)
      if (previous && document.contains(previous)) previous.focus?.({ preventScroll: true })
    }
  }, [label, role])

  return ref
}

import { useCallback, useEffect, useState } from 'react'
import { subscribe } from '../lib/dialogs'
import { useDialog } from '../hooks/useDialog'

function ConfirmBox({ dlg, onResolve }) {
  const ref = useDialog({ onClose: () => onResolve(false), label: dlg.message, role: 'alertdialog' })
  return (
    <div className="pd-dialog-overlay" onClick={() => onResolve(false)}>
      <div className="pd-dialog" ref={ref} onClick={(e) => e.stopPropagation()}>
        <p className="pd-dialog-text">{dlg.message}</p>
        <div className="pd-dialog-actions">
          <button className="pd-btn" autoFocus onClick={() => onResolve(false)}>{dlg.cancelLabel}</button>
          <button className={`pd-btn ${dlg.danger ? 'pd-btn--danger' : 'pd-btn--primary'}`} onClick={() => onResolve(true)}>
            {dlg.confirmLabel}
          </button>
        </div>
      </div>
    </div>
  )
}

function Toast({ toast, onClose }) {
  useEffect(() => {
    if (!toast.duration) return
    const t = setTimeout(onClose, toast.duration)
    return () => clearTimeout(t)
  }, [toast.duration, onClose])

  return (
    <div className={`pd-toast pd-toast--${toast.kind}`} role={toast.kind === 'error' ? 'alert' : 'status'}>
      <span className="pd-toast-text">{toast.message}</span>
      {toast.action && (
        <button className="pd-btn pd-btn--primary pd-btn--sm" onClick={() => { toast.action.onClick(); onClose() }}>
          {toast.action.label}
        </button>
      )}
      <button className="pd-toast-close" aria-label="Cerrar aviso" onClick={onClose}>✕</button>
    </div>
  )
}

/** Renderiza confirmaciones y avisos de lib/dialogs.js. Montar una sola vez. */
export default function DialogHost() {
  const [confirms, setConfirms] = useState([])
  const [toasts, setToasts] = useState([])

  useEffect(
    () =>
      subscribe((evt) => {
        if (evt.type === 'confirm') setConfirms((c) => [...c, evt])
        else if (evt.type === 'toast') setToasts((t) => [...t.slice(-3), evt])
        else if (evt.type === 'dismiss') setToasts((t) => t.filter((x) => x.id !== evt.id))
      }),
    []
  )

  const resolve = useCallback((dlg, value) => {
    dlg.resolve(value)
    setConfirms((c) => c.filter((x) => x.id !== dlg.id))
  }, [])
  const closeToast = useCallback((id) => setToasts((t) => t.filter((x) => x.id !== id)), [])

  const current = confirms[0]
  return (
    <>
      {current && <ConfirmBox key={current.id} dlg={current} onResolve={(v) => resolve(current, v)} />}
      <div className="pd-toasts" aria-live="polite">
        {toasts.map((t) => (
          <Toast key={t.id} toast={t} onClose={() => closeToast(t.id)} />
        ))}
      </div>
    </>
  )
}

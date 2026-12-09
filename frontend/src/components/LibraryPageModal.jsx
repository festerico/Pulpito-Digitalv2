import { useEffect, useRef, useState } from 'react'
import { useDialog } from '../hooks/useDialog'
import { fetchLibraryPage, fetchAdjacentLibraryPage } from '../services/library'

// Ventana flotante para leer una página completa de la biblioteca personal,
// con navegación a la página anterior / siguiente (← →).
export default function LibraryPageModal({ fuenteId, pagina, titulo, autor, seccion, onClose }) {
  const dialogRef = useDialog({ onClose, label: 'Página de la biblioteca' })
  const bodyRef = useRef(null)
  const [vista, setVista] = useState({ pagina, seccion, texto: '' })
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState(false)

  async function cargar(fn) {
    setCargando(true); setError(false)
    try {
      const r = await fn()
      if (r) setVista(r)
    } catch (e) { console.error('[library page]', e); setError(true) }
    finally {
      setCargando(false)
      bodyRef.current?.scrollTo({ top: 0 })
    }
  }

  useEffect(() => { cargar(() => fetchLibraryPage(fuenteId, pagina)) }, [fuenteId, pagina]) // eslint-disable-line react-hooks/exhaustive-deps

  const ir = dir => { if (!cargando) cargar(() => fetchAdjacentLibraryPage(fuenteId, vista.pagina, dir)) }

  useEffect(() => {
    const onKey = e => {
      if (e.key === 'ArrowLeft') ir(-1)
      else if (e.key === 'ArrowRight') ir(1)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  const parrafos = (vista.texto || '').split(/\n{2,}/).filter(Boolean)

  return (
    <div className="pd-modal-overlay" onClick={onClose}>
      <div ref={dialogRef} className="pd-modal pd-modal--analysis" onClick={e => e.stopPropagation()}>
        <div className="pd-modal-head">
          <h2>{autor ? `${autor} — ` : ''}{titulo}</h2>
          <button aria-label="Cerrar" className="pd-modal-x" onClick={onClose}>✕</button>
        </div>
        <div className="lib-page-meta">
          {vista.seccion ? `${vista.seccion} · ` : ''}p. {vista.pagina}
        </div>
        <div ref={bodyRef} className="pd-analysis-body">
          {error ? (
            <p className="lib-page-msg">No se pudo cargar la página.</p>
          ) : cargando && !vista.texto ? (
            <p className="lib-page-msg">Cargando…</p>
          ) : (
            <div className="pd-analysis-text lib-page" style={{ opacity: cargando ? 0.5 : 1 }}>
              {parrafos.map((t, i) => <p key={i}>{t}</p>)}
            </div>
          )}
        </div>
        <div className="lib-nav">
          <button onClick={() => ir(-1)} disabled={cargando}>← Anterior</button>
          <span>← → para navegar</span>
          <button onClick={() => ir(1)} disabled={cargando}>Siguiente →</button>
        </div>
      </div>
    </div>
  )
}

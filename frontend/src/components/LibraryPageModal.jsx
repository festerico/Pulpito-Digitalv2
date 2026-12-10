import { useEffect, useMemo, useRef, useState } from 'react'
import { useDialog } from '../hooks/useDialog'
import { fetchLibraryPage, fetchAdjacentLibraryPage, insertLibraryQuote } from '../services/library'
import { rangosDeReferencia, segmentarParrafo } from '../utils/libraryText'

// Ventana flotante para leer una página completa de la biblioteca personal.
// ← → cambian de página; seleccionando texto aparece "Insertar cita" (con autor y página).
export default function LibraryPageModal({ fuenteId, pagina, titulo, autor, seccion, resaltar, editor, onClose }) {
  const dialogRef = useDialog({ onClose, label: 'Página de la biblioteca' })
  const bodyRef = useRef(null)
  const [vista, setVista] = useState({ pagina, seccion, texto: '' })
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState(false)
  const [sel, setSel] = useState('')
  const [hecho, setHecho] = useState(false)
  const yaFueALaCita = useRef(false)

  async function cargar(fn) {
    setCargando(true); setError(false); setSel('')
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

  // Texto seleccionado dentro de la página (solo cuenta si está en el cuerpo de la ventana)
  useEffect(() => {
    const onSel = () => {
      const s = window.getSelection()
      const body = bodyRef.current
      if (!s || !body || !s.rangeCount) return
      if (body.contains(s.anchorNode) && body.contains(s.focusNode)) setSel(s.isCollapsed ? '' : s.toString().trim())
    }
    document.addEventListener('selectionchange', onSel)
    return () => document.removeEventListener('selectionchange', onSel)
  }, [])

  function insertar() {
    if (insertLibraryQuote(editor, { texto: sel, autor, titulo, pagina: vista.pagina })) {
      window.getSelection()?.removeAllRanges()
      setSel(''); setHecho(true); setTimeout(() => setHecho(false), 1800)
    }
  }

  // Citas a resaltar (solo si la ventana se abrió desde un versículo) y llevada de la vista hasta la primera
  const rangos = useMemo(() => rangosDeReferencia(vista.texto, resaltar), [vista.texto, resaltar])
  useEffect(() => {
    if (cargando || yaFueALaCita.current || !rangos.length) return
    const marca = bodyRef.current?.querySelector('mark.lib-cita')
    if (marca) { marca.scrollIntoView({ block: 'center' }); yaFueALaCita.current = true }
  }, [cargando, rangos])

  // Párrafos con su posición en el texto completo, para ubicar las citas
  const parrafos = []
  let pos = 0
  for (const trozo of (vista.texto || '').split(/(\n{2,})/)) {
    if (trozo && !/^\n+$/.test(trozo)) parrafos.push({ texto: trozo, desde: pos })
    pos += trozo.length
  }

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
              {parrafos.map((p, i) => (
                <p key={i}>
                  {segmentarParrafo(p.texto, p.desde, rangos).map((g, k) =>
                    g.marca ? <mark key={k} className="lib-cita">{g.texto}</mark> : g.texto)}
                </p>
              ))}
            </div>
          )}
        </div>
        <div className="lib-nav">
          <button onClick={() => ir(-1)} disabled={cargando}>← Anterior</button>
          {editor && sel ? (
            <button className="lib-insert" onMouseDown={e => e.preventDefault()} onClick={insertar}>＋ Insertar cita</button>
          ) : (
            <span>{hecho ? '✓ Cita insertada' : editor ? 'Seleccioná texto para citarlo' : '← → para navegar'}</span>
          )}
          <button onClick={() => ir(1)} disabled={cargando}>Siguiente →</button>
        </div>
      </div>
    </div>
  )
}

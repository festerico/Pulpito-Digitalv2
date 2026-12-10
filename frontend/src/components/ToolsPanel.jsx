import { useState, useEffect } from 'react'
import { createPortal } from 'react-dom'
import { runExegesis } from '../services/api'
import { API_URL } from '../config'
import { lazyComponent } from '../utils/lazyComponent'
import ConfessionCheck from './ConfessionCheck'
import ExegesisText from './ExegesisText'
import { AliasRow, IconBibleSearch, IconBookmark, IconCanvas, IconLoader, IconPDF, IconSearch, IconSlides, IconTrivia, IconWord, KO_FI_URL, MP_URL } from './tools/shared.jsx'

// Los sub-paneles pesados se descargan recién cuando el usuario los abre.
const panelFallback = (
  <div role="status" aria-label="Cargando" style={{ padding: '10px 4px' }}>
    {[100, 82, 92].map((w, i) => <div key={i} className="skeleton" style={{ height: 12, width: `${w}%`, marginBottom: 10 }} />)}
  </div>
)
const SlideGeneratorPanel = lazyComponent(
  () => import('./tools/SlideGeneratorPanel.jsx').then(m => ({ default: m.SlideGeneratorPanel })), panelFallback)
const BibleSearchPanel = lazyComponent(
  () => import('./tools/BibleSearchPanel.jsx').then(m => ({ default: m.BibleSearchPanel })), panelFallback)
const SavedSearchesPanel = lazyComponent(
  () => import('./tools/BibleSearchPanel.jsx').then(m => ({ default: m.SavedSearchesPanel })), panelFallback)
const LibrarySearchPanel = lazyComponent(
  () => import('./tools/LibrarySearchPanel.jsx').then(m => ({ default: m.LibrarySearchPanel })), panelFallback)
const TriviaLauncherPanel = lazyComponent(
  () => import('./tools/TriviaLauncherPanel.jsx').then(m => ({ default: m.TriviaLauncherPanel })), panelFallback)

// ── ToolsPanel principal ──────────────────────────────────────────────────────
export default function ToolsPanel({ onOpenCanvas, selectedVerse, reference, translation, editor, externalAnalysis, onOpenComparison, onNavigateVerse, onOpenConfessionReader }) {
  const [loading, setLoading]         = useState(false)
  const [analysis, setAnalysis]       = useState('')
  const [analysisRef, setAnalysisRef] = useState('')
  const [showSearch, setShowSearch]       = useState(false)
  const [showSaved, setShowSaved]         = useState(false)
  const [showLibrary, setShowLibrary]     = useState(false)
  const [showSlides, setShowSlides]       = useState(false)
  const [slidesEditing, setSlidesEditing] = useState(false)
  const [showTrivia, setShowTrivia]       = useState(false)
  const [canvasError, setCanvasError]     = useState(false)
  const [analysisExpanded, setAnalysisExpanded] = useState(false)

  useEffect(() => {
    if (!externalAnalysis) return
    if (externalAnalysis.loading) {
      setAnalysis('')
      setAnalysisRef(externalAnalysis.reference || '')
      setLoading(true)
    } else {
      setAnalysis(externalAnalysis.text || '')
      setAnalysisRef(externalAnalysis.reference || '')
      setLoading(false)
    }
  }, [externalAnalysis])

  useEffect(() => {
    if (!analysisExpanded) return
    const onKey = e => { if (e.key === 'Escape') setAnalysisExpanded(false) }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [analysisExpanded])

  async function analyze() {
    if (!selectedVerse) { setCanvasError(true); setTimeout(() => setCanvasError(false), 2500); return }
    // Si ya hay un resultado de este mismo versículo en pantalla, volver a
    // tocar el botón pide uno nuevo en vez de devolver el del caché.
    const fresh = !!analysis && analysisRef === reference
    try {
      setLoading(true)
      setAnalysisRef(reference)
      setAnalysis('')
      const data = await runExegesis(reference, selectedVerse.text, translation, { onChunk: setAnalysis, fresh })
      setAnalysis(data.text)
    } catch (err) {
      console.error(err)
      setAnalysis(err.partial ? `${err.partial}\n\n⚠ Se interrumpió la respuesta. Probá de nuevo.` : 'Error realizando análisis.')
    } finally {
      setLoading(false)
    }
  }

  function handleCanvas() {
    if (!selectedVerse) { setCanvasError(true); setTimeout(() => setCanvasError(false), 2500); return }
    onOpenCanvas()
  }

  const toolActive = showSearch || showSaved || showSlides || loading || !!analysis

  return (
    <div className="tools-panel">

      {/* ── Modo edición de slides: muestra solo el panel de slides expandido ── */}
      {slidesEditing && (
        <div style={{
          display: 'flex', alignItems: 'center', gap: 6,
          padding: '6px 2px 8px', borderBottom: '1px solid var(--btn-border)',
          marginBottom: 8,
        }}>
          <div style={{ fontSize: '0.65rem', color: 'var(--text-faint)', fontStyle: 'italic', flex: 1 }}>
            Editando diapositivas — resto del panel comprimido
          </div>
        </div>
      )}

      {/* ── Sección Análisis — colapsa al editar slides ── */}
      {!slidesEditing && (
        <>
          <div className="tools-section-label">Análisis</div>

          <button aria-label={selectedVerse ? 'Comparar traducciones' : 'Seleccioná un versículo primero'}
            className={`font-btn compare-btn${selectedVerse ? ' compare-btn--active' : ''}`}
            onClick={() => selectedVerse && onOpenComparison && onOpenComparison()}
            disabled={!selectedVerse}
            title={selectedVerse ? 'Comparar traducciones' : 'Seleccioná un versículo primero'}
            style={{ alignSelf: 'flex-start', marginBottom: 4 }}
          >
            ⇄
          </button>

          <button className="tool-btn primary" onClick={analyze} disabled={loading}>
            {loading ? <IconLoader /> : <IconSearch />}
            {loading ? 'Analizando...' : 'Exégesis del versículo'}
          </button>

          <button className="tool-btn" onClick={handleCanvas}>
            <IconCanvas />
            Lienzo exegético
          </button>

          {canvasError && (
            <div style={{
              fontSize: '0.7rem', color: 'var(--danger-soft)', padding: '4px 8px',
              background: 'rgba(248,113,113,0.08)',
              border: '1px solid rgba(248,113,113,0.25)', borderRadius: 5,
            }}>
              Seleccioná un versículo primero
            </div>
          )}
        </>
      )}

      {/* ── Sección Diapositivas — siempre visible ── */}
      <div className="tools-section-label">Diapositivas</div>

      <button className="tool-btn" onClick={() => {
        setShowSlides(s => !s)
        if (showSlides) setSlidesEditing(false)
      }}>
        <IconSlides />
        {showSlides ? 'Cerrar diapositivas' : 'Generar diapositivas'}
      </button>

      {showSlides && (
        <SlideGeneratorPanel
          editor={editor}
          apiUrl={API_URL}
          onEditingChange={setSlidesEditing}
        />
      )}

      {/* ── Resto: colapsa al editar slides ── */}
      {!slidesEditing && (
        <>
          <div className="tools-section-label">Exportar</div>

          <button className="tool-btn" onClick={async () => (await import('../utils/exportWord')).exportToWord(editor)}>
            <IconWord />
            Exportar Word
          </button>

          <button className="tool-btn" onClick={async () => (await import('../utils/exportPDF')).exportToPDF(editor)}>
            <IconPDF />
            Exportar PDF
          </button>

          <div className="tools-section-label">Búsqueda bíblica</div>

          <button className="tool-btn" onClick={() => setShowSearch(s => !s)}>
            <IconBibleSearch />
            {showSearch ? 'Cerrar buscador' : 'Buscar en la Biblia'}
          </button>

          {showSearch && <BibleSearchPanel editor={editor} onNavigateVerse={onNavigateVerse} onOpenConfessionReader={onOpenConfessionReader} />}

          <div className="tools-section-label">Mi biblioteca</div>

          <button className="tool-btn" onClick={() => setShowLibrary(s => !s)}>
            <span aria-hidden="true">📚</span>
            {showLibrary ? 'Cerrar biblioteca' : 'Buscar en mi biblioteca'}
          </button>

          {showLibrary && <LibrarySearchPanel editor={editor} onNavigateVerse={onNavigateVerse} />}

          <div className="tools-section-label">Búsquedas guardadas</div>

          <button className="tool-btn" onClick={() => setShowSaved(s => !s)}>
            <IconBookmark />
            {showSaved ? 'Cerrar guardadas' : 'Ver búsquedas guardadas'}
          </button>

          {showSaved && <SavedSearchesPanel />}

          <div className="tools-section-label">Trivia Bíblica</div>

          <button className="tool-btn" onClick={() => setShowTrivia(s => !s)}>
            <IconTrivia />
            {showTrivia ? 'Cerrar trivia' : 'Trivia Bíblica'}
          </button>

          {showTrivia && <TriviaLauncherPanel apiUrl={API_URL} />}

          {(analysis || loading) && (
            <div className="analysis-box">
              <div className="analysis-box-header">
                <span>{analysisRef ? `Resultado — ${analysisRef}` : 'Resultado'}</span>
                <span className="analysis-box-actions">
                  <button aria-label="Ampliar resultado"
                    className="analysis-box-close"
                    onClick={() => setAnalysisExpanded(true)}
                    title="Ampliar para leer mejor"
                  >⤢ Ampliar</button>
                  {!loading && (
                    <button aria-label="Cerrar"
                      className="analysis-box-close"
                      onClick={() => { setAnalysis(''); setAnalysisRef(''); setAnalysisExpanded(false) }}
                      title="Cerrar"
                    >✕</button>
                  )}
                </span>
              </div>
              {loading && !analysis
                ? <div style={{ padding: '16px 12px', color: 'var(--text-muted)', fontSize: '13px', display: 'flex', alignItems: 'center', gap: 8 }}>
                    <IconLoader /> Analizando...
                  </div>
                : <ExegesisText text={analysis} className="analysis-box-text" />
              }
              {!loading && analysis && <ConfessionCheck text={analysis} />}
            </div>
          )}

          {/* ── Donación — visible solo cuando ninguna herramienta está activa ── */}
          {!toolActive && (
            <div className="donation-section">
              <div className="donation-divider" />
              <p className="donation-text">
                Esta app es gratuita. Si te fue útil en el ministerio, podés colaborar con su desarrollo.
              </p>
              <a href={KO_FI_URL} target="_blank" rel="noopener noreferrer" className="donation-kofi-link">
                <img src="/support_me_on_kofi.png" alt="Support me on Ko-fi" className="donation-kofi-img" />
              </a>
              <a href={MP_URL} target="_blank" rel="noopener noreferrer" className="donation-mp-link">
                <img src="/logo-mercado-pago.png" alt="Mercado Pago" className="donation-mp-img" />
              </a>
              <div className="donation-aliases">
                <AliasRow label="ARS" alias="-festerico-" />
                <AliasRow label="USD" alias="siete.olivo.reasume" />
              </div>
            </div>
          )}

        </>
      )}
      {analysisExpanded && (analysis || loading) && createPortal(
        <div className="pd-modal-overlay" onClick={() => setAnalysisExpanded(false)}>
          <div className="pd-modal pd-modal--analysis" role="dialog" aria-modal="true"
            aria-label="Exégesis del versículo" onClick={e => e.stopPropagation()}>
            <div className="pd-modal-head">
              <h2>{analysisRef ? `Exégesis — ${analysisRef}` : 'Exégesis'}</h2>
              <button className="pd-modal-x" aria-label="Cerrar" onClick={() => setAnalysisExpanded(false)}>✕</button>
            </div>
            <div className="pd-analysis-body">
              {loading && !analysis
                ? <div style={{ color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: 8 }}><IconLoader /> Analizando...</div>
                : <ExegesisText text={analysis} className="pd-analysis-text" />}
              {!loading && analysis && <ConfessionCheck text={analysis} />}
            </div>
          </div>
        </div>,
        document.body
      )}
    </div>
  )
}

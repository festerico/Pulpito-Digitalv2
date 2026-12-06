import { notify } from '../lib/dialogs'
import { useRef, useState, useCallback } from "react"
import { Tldraw, createShapeId, DefaultColorStyle, DefaultSizeStyle, DefaultFontStyle } from "tldraw"
import "tldraw/tldraw.css"
import { API_URL } from '../config'
import { VERSE_REF_REGEX, TRANSLATIONS_META, getVerseFromLocal, getVerseFromApi } from './SermonUtils.js'
import { isTouchDevice } from './SermonUtils.js' 

// ── SVG Icons ────────────────────────────────────────────────────────────────
const IconInsert = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
    <polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/>
  </svg>
)
const IconDownload = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
    <polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/>
  </svg>
)
const IconX = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
  </svg>
)

// ── Paleta de símbolos teológicos ─────────────────────────────────────────────
const SYMBOL_CATEGORIES = [
  {
    label: 'Trinidad',
    icon: '△',
    symbols: [
      { sym: '△',   title: 'Trinidad / Padre' },
      { sym: '▽',   title: 'Triángulo invertido' },
      { sym: '✝',   title: 'Cruz latina / Cristo' },
      { sym: '☩',   title: 'Cruz griega' },
      { sym: '✞',   title: 'Cruz' },
      { sym: '☦',   title: 'Cruz ortodoxa' },
      { sym: '🕊️',  title: 'Paloma / Espíritu Santo' },
      { sym: '👁️',  title: 'Ojo / Omnisciencia' },
      { sym: 'α',   title: 'Alfa — principio' },
      { sym: 'ω',   title: 'Omega — fin' },
      { sym: 'Χρ',  title: 'Chi-Rho / Cristo' },
      { sym: 'ΙΧΘΥΣ', title: 'Ictus / Jesús Cristo Hijo de Dios Salvador' },
      { sym: '✡',   title: 'Estrella de David' },
      { sym: 'יהוה', title: 'YHWH — Tetragrama' },
      { sym: '⊕',   title: 'Unión divino-humana' },
    ]
  },
  {
    label: 'Fuego & Agua',
    icon: '🔥',
    symbols: [
      { sym: '🔥',  title: 'Fuego — purificación / juicio / Espíritu' },
      { sym: '🕯️',  title: 'Vela / Lámpara' },
      { sym: '🪔',  title: 'Lámpara de aceite' },
      { sym: '💧',  title: 'Agua — vida / bautismo' },
      { sym: '🌊',  title: 'Mar / Aguas profundas' },
      { sym: '🌧️',  title: 'Lluvia / Bendición' },
      { sym: '🌩️',  title: 'Tormenta / Juicio divino' },
      { sym: '❄️',  title: 'Hielo / Pureza' },
      { sym: '💨',  title: 'Viento / Espíritu / Ruach' },
      { sym: '☀️',  title: 'Sol / Luz / Gloria' },
      { sym: '🌙',  title: 'Luna / Noche' },
      { sym: '⭐',  title: 'Estrella / Guía' },
      { sym: '🌈',  title: 'Arco iris / Pacto' },
      { sym: '⚡',  title: 'Rayo / Poder' },
    ]
  },
  {
    label: 'Naturaleza',
    icon: '🌱',
    symbols: [
      { sym: '🌱',  title: 'Semilla / Crecimiento' },
      { sym: '🌿',  title: 'Rama / Vida' },
      { sym: '🌾',  title: 'Trigo / Cosecha' },
      { sym: '🍇',  title: 'Vid / Fruto del Espíritu' },
      { sym: '🌳',  title: 'Árbol de la Vida' },
      { sym: '🌲',  title: 'Cedro / Fortaleza' },
      { sym: '🍞',  title: 'Pan / Cuerpo de Cristo' },
      { sym: '🐚',  title: 'Concha / Mar' },
      { sym: '🪨',  title: 'Piedra / Roca / Cristo' },
      { sym: '🏔️',  title: 'Montaña alta' },
      { sym: '⛰️',  title: 'Monte / Revelación' },
      { sym: '🌍',  title: 'Mundo / Creación' },
      { sym: '🌅',  title: 'Aurora / Resurrección' },
    ]
  },
  {
    label: 'Objetos',
    icon: '⚔️',
    symbols: [
      { sym: '⚔️',  title: 'Espada de la Palabra' },
      { sym: '🛡️',  title: 'Escudo de la Fe' },
      { sym: '🗡️',  title: 'Cuchillo / Daga' },
      { sym: '🏹',  title: 'Flecha' },
      { sym: '🗝️',  title: 'Llave — autoridad / acceso' },
      { sym: '🔑',  title: 'Llave del Reino' },
      { sym: '🏺',  title: 'Vasija / Ánfora' },
      { sym: '🍷',  title: 'Copa / Cáliz — sangre de Cristo' },
      { sym: '⚗️',  title: 'Frasco / Ungüento' },
      { sym: '🧴',  title: 'Aceite de unción' },
      { sym: '📜',  title: 'Rollo / Escrituras' },
      { sym: '📖',  title: 'Libro / Biblia' },
      { sym: '✍️',  title: 'Escritura / Revelación' },
      { sym: '⚖️',  title: 'Balanza / Justicia' },
      { sym: '🎺',  title: 'Trompeta / Llamado' },
      { sym: '🪗',  title: 'Instrumento / Adoración' },
      { sym: '🪙',  title: 'Moneda / Redención' },
      { sym: '⚓',  title: 'Ancla / Esperanza' },
      { sym: '🧱',  title: 'Piedra angular' },
    ]
  },
  {
    label: 'Lugares',
    icon: '🚪',
    symbols: [
      { sym: '🚪',  title: 'Puerta — "Yo soy la puerta"' },
      { sym: '🏛️',  title: 'Templo / Santuario' },
      { sym: '⛪',  title: 'Iglesia / Ekklesia' },
      { sym: '🕌',  title: 'Lugar sagrado' },
      { sym: '🏕️',  title: 'Desierto / Tabernáculo' },
      { sym: '⛺',  title: 'Tienda / Morada' },
      { sym: '🌆',  title: 'Ciudad / Sión' },
      { sym: '🏰',  title: 'Fortaleza / Castillo fuerte' },
      { sym: '🛤️',  title: 'Camino — "Yo soy el camino"' },
      { sym: '🌉',  title: 'Puente / Mediación' },
      { sym: '⚰️',  title: 'Sepulcro / Muerte / Resurrección' },
      { sym: '🗺️',  title: 'Tierra prometida / Mapa' },
    ]
  },
  {
    label: 'Figuras',
    icon: '👑',
    symbols: [
      { sym: '👑',  title: 'Corona / Rey de reyes' },
      { sym: '🐑',  title: 'Cordero — sacrificio / mansedumbre' },
      { sym: '🐏',  title: 'Carnero / Sacrificio' },
      { sym: '🐟',  title: 'Pez / ΙΧΘΥΣ' },
      { sym: '🦁',  title: 'León de Judá' },
      { sym: '🐍',  title: 'Serpiente — pecado / Satanás' },
      { sym: '🦅',  title: 'Águila — fuerza renovada' },
      { sym: '🐦',  title: 'Ave / Gorrión — providencia' },
      { sym: '🐉',  title: 'Dragón — Apocalipsis' },
      { sym: '🤲',  title: 'Manos abiertas — oración / entrega' },
      { sym: '🙏',  title: 'Adoración / Petición' },
      { sym: '👤',  title: 'Persona / Alma' },
      { sym: '👥',  title: 'Pueblo / Comunidad / Iglesia' },
      { sym: '👶',  title: 'Niño / Nuevo nacimiento' },
    ]
  },
  {
    label: 'Relaciones',
    icon: '→',
    symbols: [
      { sym: '→',   title: 'Acción / Dirección' },
      { sym: '←',   title: 'Retorno / Arrepentimiento' },
      { sym: '↑',   title: 'Ascenso / Hacia Dios' },
      { sym: '↓',   title: 'Descenso / Encarnación' },
      { sym: '↔',   title: 'Relación mutua / Pacto' },
      { sym: '↕',   title: 'Movimiento vertical' },
      { sym: '⇒',   title: 'Consecuencia / Por tanto' },
      { sym: '⇐',   title: 'Causa / Porque' },
      { sym: '⇔',   title: 'Equivalencia / Tipo-antitipo' },
      { sym: '⟲',   title: 'Ciclo / Proceso' },
      { sym: '∞',   title: 'Eternidad' },
      { sym: '♾️',  title: 'Infinito' },
      { sym: '◯',   title: 'Pacto / Totalidad' },
      { sym: '✦',   title: 'Énfasis / Punto clave' },
      { sym: '❗',  title: '¡Atención! / Advertencia' },
      { sym: '❓',  title: 'Pregunta / Problema hermenéutico' },
      { sym: '✅',  title: 'Cumplimiento / Confirmado' },
      { sym: '❌',  title: 'Negación / Ruptura del pacto' },
    ]
  },
]

// ─────────────────────────────────────────────────────────────────────────────

function resizeBlobToMaxWidth(blob, maxWidth = 720) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(blob)
    const img = new Image()
    img.onload = () => {
      URL.revokeObjectURL(url)
      const ratio = Math.min(1, maxWidth / img.width)
      const w = Math.round(img.width * ratio)
      const h = Math.round(img.height * ratio)
      const cvs = document.createElement("canvas")
      cvs.width = w; cvs.height = h
      cvs.getContext("2d").drawImage(img, 0, 0, w, h)
      cvs.toBlob((resized) => resolve(resized), "image/jpeg", 0.92)
    }
    img.onerror = reject
    img.src = url
  })
}

const BG_PRESETS = [
  { label: 'Blanco',      value: '#ffffff' },
  { label: 'Crema',       value: '#fdf6e3' },
  { label: 'Negro',       value: '#1a1a1a' },
  { label: 'Azul noche',  value: '#1e2a3a' },
  { label: 'Verde oliva', value: '#2d3b2d' },
  { label: 'Gris',        value: '#2b2b2b' },
]

export default function ExegesisCanvas({ verse, onClose, onSave, isMobile = false, translation = 'nbla' }) {
  const editorRef            = useRef(null)
  const [bgColor, setBgColor]             = useState('#ffffff')
  const [showBgPicker, setShowBgPicker]   = useState(false)
  const [showSymbols, setShowSymbols]     = useState(false)
  const [activeCategory, setActiveCategory] = useState(0)
  const [verseInput, setVerseInput]         = useState('')
  const [verseLoading, setVerseLoading]     = useState(false)
  const [verseError, setVerseError]         = useState('')
  const verseInputRef = useRef(null)

  const handleMount = (editor) => {
    editorRef.current = editor

    // Estilos por defecto para texto nuevo
    editor.setStyleForNextShapes(DefaultColorStyle, 'black')
    editor.setStyleForNextShapes(DefaultSizeStyle, 's')

    if (verse && editor.getCurrentPageShapeIds().size === 0) {
      const words = verse.split(/\s+/).filter(Boolean)
      let x = 80
      const y = 260
      const shapes = words.map((word) => {
        const id = createShapeId()
        const estimatedWidth = word.length * 19 + 32
        const shape = {
          id, type: "text", x, y,
          props: {
            size: "l",
            richText: {
              type: "doc",
              content: [{ type: "paragraph", content: [{ type: "text", text: word }] }],
            },
          },
        }
        x += estimatedWidth
        return shape
      })
      editor.createShapes(shapes)
      setTimeout(() => editor.zoomToFit(), 150)
    }
  }

  // Insertar símbolo en el centro del viewport
  const insertSymbol = (sym) => {
    const editor = editorRef.current
    if (!editor) return
    const bounds = editor.getViewportPageBounds()
    const cx = bounds.x + bounds.w / 2
    const cy = bounds.y + bounds.h / 2
    const id = createShapeId()
    editor.createShapes([{
      id,
      type: 'text',
      x: cx - 24,
      y: cy - 24,
      props: {
        size: 'xl',
        richText: {
          type: 'doc',
          content: [{ type: 'paragraph', content: [{ type: 'text', text: sym }] }],
        },
      },
    }])
    editor.select(id)
  }

  // ── Buscar e insertar versículo desde referencia ─────────────────────────
  const insertVerseFromRef = useCallback(async (rawRef) => {
    const ref = rawRef.trim()
    if (!ref) return
    setVerseLoading(true)
    setVerseError('')
    try {
      const meta    = TRANSLATIONS_META[translation]
      const isLocal = meta?.local ?? false
      const label   = meta?.label || translation.toUpperCase()
      const text    = isLocal
        ? await getVerseFromLocal(translation, ref)
        : await getVerseFromApi(translation, ref, API_URL)
      if (!text) { setVerseError('Versículo no encontrado'); return }

      const editor = editorRef.current
      if (!editor) return
      const words = (text + ' — ' + ref + ' (' + label + ')').split(/\s+/).filter(Boolean)
      const bounds = editor.getViewportPageBounds()
      let x = bounds.x + 40
      const y = bounds.y + bounds.h / 2
      const shapes = words.map((word) => {
        const id = createShapeId()
        const estimatedWidth = word.length * 14 + 24
        const shape = {
          id, type: 'text', x, y,
          props: {
            size: 'm',
            richText: {
              type: 'doc',
              content: [{ type: 'paragraph', content: [{ type: 'text', text: word }] }],
            },
          },
        }
        x += estimatedWidth
        return shape
      })
      editor.createShapes(shapes)
      setVerseInput('')
      verseInputRef.current?.focus()
    } catch(e) {
      setVerseError('Error al buscar el versículo')
    } finally {
      setVerseLoading(false)
    }
  }, [translation])

  const exportBlob = async () => {
    const editor = editorRef.current
    if (!editor) return null
    const shapeIds   = editor.getCurrentPageShapeIds()
    const selectedIds = editor.getSelectedShapeIds()
    if (shapeIds.size === 0) { notify('El lienzo está vacío'); return null }
    const idsToExport = selectedIds.size > 0 ? [...selectedIds] : [...shapeIds]
    try {
      const { blob } = await editor.toImage(idsToExport, { format: "jpeg", quality: 0.92, background: true })
      return blob
    } catch (err) { console.error("Error al exportar:", err); return null }
  }

  const handleInsertInEditor = async () => {
    const blob = await exportBlob()
    if (!blob) return
    const resized = await resizeBlobToMaxWidth(blob, 720)
    const reader = new FileReader()
    reader.readAsDataURL(resized)
    reader.onloadend = () => { onSave(reader.result); onClose() }
  }

  const handleDownload = async () => {
    const blob = await exportBlob()
    if (!blob) return
    const url = URL.createObjectURL(blob)
    const a = document.createElement("a")
    a.href = url; a.download = "exegesis.jpg"
    document.body.appendChild(a); a.click()
    document.body.removeChild(a); URL.revokeObjectURL(url)
  }

  const btnPadding = isMobile ? '9px 12px' : '6px 12px'

  return (
    <div role="dialog" aria-modal="true" aria-label="Lienzo exegético" style={{
      position: "fixed", top: 0, left: 0, width: "100vw", height: "100vh",
      background: "var(--bg-main)", zIndex: 9999, display: "flex", flexDirection: "column"
    }}>

      <style>{`.tl-background { background: ${bgColor} !important; }`}</style>

      {/* ── Toolbar principal ── */}
      <div style={{
        padding: isMobile ? '8px 10px' : '10px 14px',
        borderBottom: '1px solid var(--border)',
        display: 'flex',
        flexDirection: isMobile ? 'column' : 'row',
        alignItems: isMobile ? 'stretch' : 'center',
        justifyContent: 'space-between',
        gap: isMobile ? '6px' : '12px',
        background: 'var(--bg-panel)',
        flexShrink: 0,
      }}>

        {!isMobile && (
          <span className="canvas-hint">
            Arrastrá cada palabra con la herramienta de selección (V)
          </span>
        )}

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: isMobile ? '5px' : '6px' }}>

          {/* Selector de fondo */}
          <div style={{ position: 'relative' }}>
            <button
              className="canvas-btn"
              onClick={() => setShowBgPicker(p => !p)}
              title="Color de fondo"
              style={{ display: 'flex', alignItems: 'center', gap: 6, padding: btnPadding }}
            >
              <span style={{
                display: 'inline-block', width: 14, height: 14,
                borderRadius: 3, background: bgColor,
                border: '1px solid rgba(255,255,255,0.25)', flexShrink: 0,
              }} />
              Fondo
            </button>
            {showBgPicker && (
              <div style={{
                position: 'absolute', top: '110%',
                left: isMobile ? 0 : 'auto', right: isMobile ? 'auto' : 0,
                zIndex: 100, background: 'var(--bg-sidebar, #1e1e1e)',
                border: '1px solid var(--border, #333)', borderRadius: 8,
                padding: '10px 12px', display: 'flex', flexDirection: 'column', gap: 6,
                boxShadow: '0 8px 24px rgba(0,0,0,0.4)', minWidth: 150,
              }}>
                <span style={{ fontSize: 11, color: 'var(--text-muted)', marginBottom: 2 }}>Presets</span>
                {BG_PRESETS.map(p => (
                  <button key={p.value}
                    onClick={() => { setBgColor(p.value); setShowBgPicker(false) }}
                    style={{
                      display: 'flex', alignItems: 'center', gap: 8,
                      background: bgColor === p.value ? 'var(--bg-hover, #2a2a2a)' : 'transparent',
                      border: 'none', borderRadius: 5, padding: '5px 6px',
                      cursor: 'pointer', color: 'var(--text-main, #eee)', fontSize: 13, textAlign: 'left',
                    }}
                  >
                    <span style={{ width: 16, height: 16, borderRadius: 3, background: p.value, border: '1px solid rgba(255,255,255,0.2)', flexShrink: 0 }} />
                    {p.label}
                  </button>
                ))}
                <div style={{ borderTop: '1px solid var(--border, #333)', marginTop: 4, paddingTop: 6 }}>
                  <span style={{ fontSize: 11, color: 'var(--text-muted)', display: 'block', marginBottom: 4 }}>Personalizado</span>
                  <input type="color" value={bgColor} onChange={e => setBgColor(e.target.value)}
                    style={{ width: '100%', height: 28, cursor: 'pointer', borderRadius: 4, border: 'none' }} />
                </div>
              </div>
            )}
          </div>

          {/* ── Buscador de versículos ── */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 4, flex: isMobile ? '1 1 100%' : '0 1 260px' }}>
            <div style={{ position: 'relative', flex: 1 }}>
              <input
                ref={verseInputRef}
                value={verseInput}
                onChange={e => { setVerseInput(e.target.value); setVerseError('') }}
                onKeyDown={e => {
                  if (e.key === 'Tab' || e.key === 'Enter') {
                    e.preventDefault()
                    const match = verseInput.match(VERSE_REF_REGEX)
                    const ref = match ? match[1] : verseInput
                    if (ref.trim()) insertVerseFromRef(ref)
                  }
                }}
                placeholder="Jn 3:16  →  Tab"
                disabled={verseLoading}
                style={{
                  width: '100%',
                  height: 30,
                  padding: '0 8px',
                  fontSize: '0.78rem',
                  background: 'var(--btn-bg, #2a2a2a)',
                  border: `1px solid ${verseError ? '#f87171' : 'var(--btn-border, #444)'}`,
                  borderRadius: 5,
                  color: 'var(--text, #eee)',
                  outline: 'none',
                  fontFamily: 'Georgia, serif',
                }}
              />
              {verseError && (
                <span style={{ position: 'absolute', top: '110%', left: 0, fontSize: '0.65rem', color: '#f87171', whiteSpace: 'nowrap' }}>
                  {verseError}
                </span>
              )}
            </div>
            <button
              className="canvas-btn"
              onClick={() => {
                const match = verseInput.match(VERSE_REF_REGEX)
                const ref = match ? match[1] : verseInput
                if (ref.trim()) insertVerseFromRef(ref)
              }}
              disabled={verseLoading || !verseInput.trim()}
              title="Insertar versículo"
              style={{ padding: btnPadding, whiteSpace: 'nowrap', opacity: verseInput.trim() ? 1 : 0.4 }}
            >
              {verseLoading ? '…' : '↵'}
            </button>
          </div>

          {/* Toggle paleta de símbolos */}
          <button
            className="canvas-btn"
            onClick={() => setShowSymbols(s => !s)}
            title="Paleta de símbolos teológicos"
            style={{
              padding: btnPadding, display: 'flex', alignItems: 'center', gap: 6,
              background: showSymbols ? 'var(--accent)' : undefined,
              color: showSymbols ? '#fff' : undefined,
              borderColor: showSymbols ? 'var(--accent)' : undefined,
            }}
          >
            ✦ Símbolos {showSymbols ? '▲' : '▼'}
          </button>

          <button className="canvas-btn canvas-btn-primary" onClick={handleInsertInEditor}
            style={{ padding: btnPadding, flex: isMobile ? '1' : 'none' }}>
            <IconInsert /> Insertar en sermón
          </button>

          <button className="canvas-btn" onClick={handleDownload}
            style={{ padding: btnPadding, flex: isMobile ? '1' : 'none' }}>
            <IconDownload /> {isMobile ? 'Guardar' : 'Guardar imagen'}
          </button>

          <button className="canvas-btn canvas-btn-close" onClick={onClose}
            style={{ padding: btnPadding }}>
            <IconX /> {!isMobile && 'Cerrar'}
          </button>

        </div>

        {isMobile && (
          <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontStyle: 'italic' }}>
            Usá el dedo para mover los elementos (herramienta V)
          </span>
        )}
      </div>

      {/* ── Paleta de símbolos colapsable ── */}
      {showSymbols && (
        <div style={{
          background: 'var(--bg-panel)',
          borderBottom: '1px solid var(--border)',
          flexShrink: 0,
          display: 'flex',
          flexDirection: 'column',
        }}>
          {/* Tabs de categorías */}
          <div style={{
            display: 'flex', overflowX: 'auto', gap: 2,
            padding: '6px 10px 0',
            borderBottom: '1px solid var(--border)',
          }}>
            {SYMBOL_CATEGORIES.map((cat, i) => (
              <button key={i}
                onClick={() => setActiveCategory(i)}
                style={{
                  padding: '5px 10px',
                  fontSize: '0.72rem', fontWeight: 600,
                  whiteSpace: 'nowrap',
                  background: 'none', cursor: 'pointer',
                  border: 'none',
                  borderBottom: activeCategory === i
                    ? '2px solid var(--accent)' : '2px solid transparent',
                  color: activeCategory === i ? 'var(--accent)' : 'var(--text-muted)',
                  transition: 'all 0.15s',
                }}
              >
                {cat.icon} {cat.label}
              </button>
            ))}
          </div>

          {/* Símbolos de la categoría activa */}
          <div style={{
            display: 'flex', flexWrap: 'wrap', gap: 4,
            padding: '8px 10px',
            maxHeight: 110, overflowY: 'auto',
          }}>
            {SYMBOL_CATEGORIES[activeCategory].symbols.map((s, i) => (
              <button key={i}
                onClick={() => insertSymbol(s.sym)}
                title={s.title}
                style={{
                  width: 36, height: 36,
                  fontSize: s.sym.length > 2 ? '0.6rem' : '1.2rem',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  background: 'var(--btn-bg)',
                  border: '1px solid var(--btn-border)',
                  borderRadius: 6, cursor: 'pointer',
                  transition: 'all 0.12s',
                  lineHeight: 1,
                  color: 'var(--text)',
                  fontFamily: 'system-ui, sans-serif',
                  padding: 0,
                }}
                onMouseEnter={e => {
                  e.currentTarget.style.background = 'var(--bg-hover)'
                  e.currentTarget.style.borderColor = 'var(--accent)'
                  e.currentTarget.style.transform = 'scale(1.15)'
                }}
                onMouseLeave={e => {
                  e.currentTarget.style.background = 'var(--btn-bg)'
                  e.currentTarget.style.borderColor = 'var(--btn-border)'
                  e.currentTarget.style.transform = 'scale(1)'
                }}
              >
                {s.sym}
              </button>
            ))}
          </div>

          {/* Tooltip de la categoría */}
          <div style={{
            padding: '3px 12px 6px',
            fontSize: '0.67rem',
            color: 'var(--text-faint)',
            fontStyle: 'italic',
          }}>
            Click en el símbolo para insertarlo en el lienzo
          </div>
        </div>
      )}

      {/* ── Canvas tldraw ── */}
      <div style={{ flex: 1 }} onTouchStart={e => e.stopPropagation()}>
        <Tldraw licenseKey="tldraw-federico-bassi-2027-06-02/WyJGdUI4S25FbyIsWyIqLnB1bHBpdG8tZGlnaXRhbC1sZW1vbi52ZXJjZWwuYXBwIl0sOSwiMjAyNy0wNi0wMiJd.NIJakMHnvnPeH/rfFxRjpAR8fX43qfMGj22rZePITpVCjTS8NuMLez9aPdYNfqGJJMxU3q5oBdPwBzIpIy4ckA" onMount={handleMount} />
      </div>
    </div>
  )
}

import { useState, useEffect, useReducer, useRef, useCallback, useMemo } from 'react'
import { apiFetch } from '../../services/api'
import { extractStructuredText } from '../SermonUtils.js'
import { IconDownload, IconImage, IconLoader, IconSlides } from './shared.jsx'
import { buildPresentationHTML } from './presentationTemplate.js'

// ── Paletas de color para diapositivas ───────────────────────────────────────
// Paletas predefinidas (siempre disponibles)
const PRESET_PALETTES = [
  { id: 'midnight', label: 'Noche',    bg: '1a1a2e', title: 'e8c99a', text: 'f0ead6', accent: 'c9a96e', verseBg: '0f0f1a' },
  { id: 'olive',    label: 'Olivo',    bg: '2d3a1f', title: 'f5e6c8', text: 'e8dcc8', accent: 'd4a843', verseBg: '1a2210' },
  { id: 'slate',    label: 'Pizarra',  bg: '2c3e50', title: 'ecf0f1', text: 'bdc3c7', accent: '3498db', verseBg: '1a2530' },
  { id: 'ivory',    label: 'Marfil',   bg: 'faf6f0', title: '3d2b1f', text: '5c4a3a', accent: '8b6534', verseBg: 'ede8e0' },
  { id: 'forest',   label: 'Bosque',   bg: '1e3a2f', title: 'f0e6d3', text: 'd4c9b8', accent: '7eb87e', verseBg: '0f2018' },
  { id: 'burgundy', label: 'Borgoña',  bg: '3d0c11', title: 'f5e6d3', text: 'e8d5c0', accent: 'c9734a', verseBg: '25060a' },
]

// Resuelve la paleta activa: puede ser preset o custom
export function resolvePalette(paletteId, customPalette) {
  if (paletteId === 'custom' && customPalette) return customPalette
  return PRESET_PALETTES.find(p => p.id === paletteId) || PRESET_PALETTES[0]
}

// Compatibilidad: buildPresentationHTML y exports usan SLIDE_PALETTES como alias
const SLIDE_PALETTES = PRESET_PALETTES

// ── Carga pptxgenjs desde CDN ─────────────────────────────────────────────────

// ── Cargadores de scripts externos con reintento automático ──────────────────
function makeScriptLoader(src, globalKey) {
  let promise = null
  return function load() {
    if (window[globalKey]) return Promise.resolve(window[globalKey])
    if (promise) return promise
    promise = new Promise((resolve, reject) => {
      const existing = document.querySelector(`script[src="${src}"]`)
      if (existing) {
        const poll = setInterval(() => {
          if (window[globalKey]) { clearInterval(poll); resolve(window[globalKey]) }
        }, 50)
        setTimeout(() => { clearInterval(poll); reject(new Error(`Timeout esperando ${globalKey}`)) }, 10000)
        return
      }
      const script = document.createElement('script')
      script.src = src
      script.onload = () => {
        if (window[globalKey]) resolve(window[globalKey])
        else reject(new Error(`${globalKey} no disponible tras carga`))
      }
      script.onerror = () => {
        promise = null  // permite reintentar
        reject(new Error(`No se pudo cargar ${src}`))
      }
      document.head.appendChild(script)
    })
    return promise
  }
}

const loadPptxGen = makeScriptLoader(
  'https://cdn.jsdelivr.net/npm/pptxgenjs@3.12.0/dist/pptxgen.bundle.js',
  'PptxGenJS'
)

const loadJSZip = makeScriptLoader(
  'https://cdn.jsdelivr.net/npm/jszip@3.10.1/dist/jszip.min.js',
  'JSZip'
)

const IconCast = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M2 8.5A12.5 12.5 0 0 1 14.5 21"/><path d="M2 13a8 8 0 0 1 8 8"/>
    <path d="M2 18a3 3 0 0 1 3 3"/><rect x="14" y="3" width="8" height="14" rx="2"/>
  </svg>
)

// ── Reducer de slides con historial deshacer/rehacer ─────────────────────────
const MAX_HISTORY = 30

function slidesReducer(state, action) {
  const { slides, past, future } = state
  switch (action.type) {
    case 'SET': {
      // Reemplaza todo el estado (ej: carga inicial desde IA)
      return { slides: action.slides, past: [], future: [] }
    }
    case 'UPDATE': {
      // Mutación normal — guarda el estado anterior en el historial
      const newPast = [...past, slides].slice(-MAX_HISTORY)
      return { slides: action.slides, past: newPast, future: [] }
    }
    case 'PATCH_SILENT': {
      // Igual que UPDATE pero sin tocar el historial de deshacer/rehacer.
      // Se usa para las búsquedas automáticas de fotos de fondo — si cada
      // foto que va llegando de a una empujara al historial, "deshacer"
      // dejaría de servir para lo que el usuario realmente edita a mano.
      return { slides: action.slides, past, future }
    }
    case 'UNDO': {
      if (past.length === 0) return state
      const prev = past[past.length - 1]
      return { slides: prev, past: past.slice(0, -1), future: [slides, ...future] }
    }
    case 'REDO': {
      if (future.length === 0) return state
      const next = future[0]
      return { slides: next, past: [...past, slides], future: future.slice(1) }
    }
    default: return state
  }
}

// ── SlideImageEditor ─────────────────────────────────────────────────────────
// Controla el fondo con foto de UNA diapositiva: muestra el thumbnail actual
// (si hay), el crédito al fotógrafo (obligatorio para Unsplash), y permite
// buscar de nuevo con otras palabras clave, pedir otra opción con la misma
// query, o sacar la foto y volver al color sólido.
function SlideImageEditor({ slide, idx, loading, onSearch, onRemove }) {
  const [query, setQuery] = useState(slide.imageQuery || '')
  useEffect(() => { setQuery(slide.imageQuery || '') }, [idx])

  function doSearch() {
    if (!query.trim() || loading) return
    onSearch(query.trim())
  }

  return (
    <div>
      <label style={{ fontSize:'0.62rem', color:'var(--text-faint)', fontWeight:600, display:'block', marginBottom:3 }}>FONDO CON FOTO</label>

      {slide.image && (
        <div style={{
          display: 'flex', gap: 8, alignItems: 'center', marginBottom: 6,
          padding: 6, borderRadius: 6, background: 'var(--bg-panel)', border: '1px solid var(--btn-border)',
        }}>
          <img src={slide.image.thumbUrl} alt="" style={{
            width: 52, height: 38, objectFit: 'cover', borderRadius: 4, flexShrink: 0,
          }} />
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: '0.64rem', color: 'var(--text-muted)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              Foto:{' '}
              {slide.image.photographerUrl
                ? <a href={slide.image.photographerUrl} target="_blank" rel="noopener noreferrer" style={{ color: 'var(--accent)' }}>{slide.image.photographer}</a>
                : slide.image.photographer}
              {' · '}{slide.image.source === 'unsplash' ? 'Unsplash' : 'Pexels'}
            </div>
          </div>
        </div>
      )}

      {!slide.image && slide.imageNotFound && (
        <p style={{ fontSize: '0.64rem', color: '#f59e0b', margin: '0 0 6px 0' }}>
          No se encontró ninguna foto para esa búsqueda — probá con otras palabras.
        </p>
      )}

      <div style={{ display: 'flex', gap: 5 }}>
        <input
          value={query}
          onChange={e => setQuery(e.target.value)}
          onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); doSearch() } }}
          placeholder="Ej: open bible wooden table"
          style={{ flex: 1, padding: '5px 8px', fontSize: '0.72rem',
            background: 'var(--bg-panel)', border: '1px solid var(--btn-border)',
            borderRadius: 5, color: 'var(--text)', outline: 'none' }}
          onFocus={e => e.target.style.borderColor = 'var(--accent)'}
          onBlur={e => e.target.style.borderColor = 'var(--btn-border)'}
        />
        <button onClick={doSearch} disabled={loading || !query.trim()} style={{
          padding: '5px 10px', fontSize: '0.7rem', fontWeight: 600, flexShrink: 0,
          background: 'var(--btn-bg)', border: '1px solid var(--btn-border)',
          borderRadius: 5, color: loading ? 'var(--text-faint)' : 'var(--accent)',
          cursor: loading || !query.trim() ? 'default' : 'pointer',
        }}>
          {loading ? <IconLoader /> : (slide.image ? '🔄 Otra' : '🔍 Buscar')}
        </button>
        {slide.image && (
          <button aria-label="Quitar foto, usar color sólido" onClick={onRemove} title="Quitar foto, usar color sólido" style={{
            padding: '5px 8px', fontSize: '0.7rem', flexShrink: 0,
            background: 'transparent', border: '1px solid var(--btn-border)',
            borderRadius: 5, color: 'var(--text-faint)', cursor: 'pointer',
          }}>✕</button>
        )}
      </div>
      <p style={{ fontSize: '0.6rem', color: 'var(--text-faint)', margin: '4px 0 0 0', fontStyle: 'italic' }}>
        Palabras clave en inglés funcionan mejor en el buscador de fotos.
      </p>
    </div>
  )
}

export function SlideGeneratorPanel({ editor, apiUrl, onEditingChange }) {
  const [palette, setPalette]           = useState('midnight')
  const [customPalette, setCustomPalette] = useState(null)
  const [pickerColor, setPickerColor]   = useState('#1a1a2e')
  const [generatingPal, setGeneratingPal] = useState(false)
  const [palError, setPalError]         = useState('')
  const [generating, setGenerating]     = useState(false)
  const [state, dispatch]               = useReducer(slidesReducer, { slides: null, past: [], future: [] })
  const { slides, past, future }        = state
  const canUndo = past.length > 0
  const canRedo = future.length > 0
  const [error, setError]               = useState('')
  const [slidesTruncated, setSlidesTruncated] = useState(false)
  const [editingIdx, setEditingIdx]     = useState(null)
  const [exporting, setExporting]       = useState('')
  const [confirmRegen, setConfirmRegen] = useState(false)
  const presentationUrlRef              = useRef(null)
  const onEditingChangeRef              = useRef(onEditingChange)

  // ── Fondos con fotos reales (Unsplash / Pexels) ───────────────────────────
  const [useImages, setUseImages]       = useState(false)   // toggle global, apagado por defecto (comportamiento anterior intacto)
  const [imageLoadingIdx, setImageLoadingIdx] = useState(() => new Set()) // qué diapositivas están buscando/confirmando foto ahora mismo
  const slidesRefForImages              = useRef(slides)
  useEffect(() => { slidesRefForImages.current = slides }, [slides])

  function setSlideImageLoading(idx, isLoading) {
    setImageLoadingIdx(prev => {
      const next = new Set(prev)
      if (isLoading) next.add(idx); else next.delete(idx)
      return next
    })
  }

  // Ids de fotos ya usadas en otras diapositivas — evita repetir la misma
  // foto dos veces en el mismo set (los imageQuery de un sermón suelen ser
  // parecidos: "open bible", "church interior", etc.)
  function usedImageIds() {
    return (slidesRefForImages.current || [])
      .map(s => s.image?.id)
      .filter(Boolean)
  }

  // Busca y confirma una foto para UNA diapositiva: la busca, y si encuentra
  // resultado, además la descarga en base64 del lado del servidor (para
  // poder incrustarla en .pptx/.jpg sin líos de CORS) y dispara el trigger
  // de cumplimiento de Unsplash. Todo en un solo flujo porque no tiene
  // sentido guardar una foto "a medias" sin poder exportarla después.
  async function fetchImageForSlide(idx, query) {
    if (!query || !query.trim()) return
    setSlideImageLoading(idx, true)
    try {
      const res = await apiFetch(`${apiUrl}/api/slide-image`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query, excludeIds: usedImageIds() }),
      })
      if (!res.ok) throw new Error(`Error ${res.status}`)
      const data = await res.json()
      if (!data.image) {
        // No se encontró nada — no es un error, la diapositiva se queda
        // con su color de fondo sólido tal como estaba.
        dispatch({ type: 'PATCH_SILENT', slides: (slidesRefForImages.current || []).map((s, i) =>
          i === idx ? { ...s, image: null, imageNotFound: true } : s
        )})
        return
      }

      // Descargar en base64 + disparar el trigger de Unsplash
      const dlRes = await apiFetch(`${apiUrl}/api/slide-image-download`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          url: data.image.url,
          downloadLocation: data.image.downloadLocation,
          source: data.image.source,
        }),
      })
      const dlData = dlRes.ok ? await dlRes.json() : null

      dispatch({ type: 'PATCH_SILENT', slides: (slidesRefForImages.current || []).map((s, i) =>
        i === idx ? { ...s, image: { ...data.image, dataUri: dlData?.dataUri || null }, imageNotFound: false } : s
      )})
    } catch (err) {
      console.error('[fetchImageForSlide]', err)
      dispatch({ type: 'PATCH_SILENT', slides: (slidesRefForImages.current || []).map((s, i) =>
        i === idx ? { ...s, image: null, imageNotFound: true } : s
      )})
    } finally {
      setSlideImageLoading(idx, false)
    }
  }

  // Dispara la búsqueda para todas las diapositivas que tengan imageQuery,
  // de a poco (3 en simultáneo) para no saturar la API de fotos ni la
  // función serverless.
  async function fetchImagesForAllSlides(slidesToFetch) {
    const CONCURRENCY = 3
    const queue = slidesToFetch
      .map((s, i) => ({ idx: i, query: s.imageQuery, hasImage: !!s.image }))
      .filter(item => item.query && !item.hasImage)
    let cursor = 0
    async function worker() {
      while (cursor < queue.length) {
        const item = queue[cursor++]
        await fetchImageForSlide(item.idx, item.query)
      }
    }
    await Promise.all(Array.from({ length: Math.min(CONCURRENCY, queue.length) }, worker))
  }

  function removeSlideImage(idx) {
    dispatch({ type: 'PATCH_SILENT', slides: (slidesRefForImages.current || []).map((s, i) =>
      i === idx ? { ...s, image: null, imageNotFound: false } : s
    )})
  }

  // Toggle global: si el usuario lo prende con diapositivas ya generadas
  // (que todavía no tienen foto), dispara la búsqueda ahí mismo — no hace
  // falta volver a generar las diapositivas desde cero.
  function toggleUseImages() {
    const next = !useImages
    setUseImages(next)
    if (next && slidesRefForImages.current) {
      fetchImagesForAllSlides(slidesRefForImages.current)
    }
  }

  useEffect(() => { onEditingChangeRef.current = onEditingChange }, [onEditingChange])
  useEffect(() => {
    onEditingChangeRef.current?.(slides !== null && editingIdx !== null)
  }, [editingIdx, slides])
  useEffect(() => () => {
    if (presentationUrlRef.current) { URL.revokeObjectURL(presentationUrlRef.current); presentationUrlRef.current = null }
  }, [])

  function revokePresentationUrl() {
    if (presentationUrlRef.current) { URL.revokeObjectURL(presentationUrlRef.current); presentationUrlRef.current = null }
  }

  // setSlides: wrapper para dispatch que acepta valor o función
  // Usa un ref para siempre tener el slides actual, evitando stale closure
  const slidesRef = useRef(slides)
  useEffect(() => { slidesRef.current = slides }, [slides])

  const setSlides = useCallback(slidesOrFn => {
    const current = slidesRef.current || []
    const next = typeof slidesOrFn === 'function' ? slidesOrFn(current) : slidesOrFn
    dispatch({ type: 'UPDATE', slides: next })
  }, [])

  // Helpers de edición — usan dispatch directo para evitar cualquier stale closure
  const updateSlide = useCallback((idx, patch) => {
    dispatch({ type: 'UPDATE', slides: (slidesRef.current || []).map((s, i) => i === idx ? { ...s, ...patch } : s) })
  }, [])

  const updateSlidePoint = useCallback((idx, pi, value) => {
    dispatch({ type: 'UPDATE', slides: (slidesRef.current || []).map((s, i) =>
      i === idx ? { ...s, points: (s.points || []).map((p, j) => j === pi ? value : p) } : s
    )})
  }, [])

  const removeSlidePoint = useCallback((idx, pi) => {
    dispatch({ type: 'UPDATE', slides: (slidesRef.current || []).map((s, i) =>
      i === idx ? { ...s, points: (s.points || []).filter((_, j) => j !== pi) } : s
    )})
  }, [])

  const addSlidePoint = useCallback((idx) => {
    dispatch({ type: 'UPDATE', slides: (slidesRef.current || []).map((s, i) =>
      i === idx ? { ...s, points: [...(s.points || []), ''] } : s
    )})
  }, [])

  async function generateCustomPalette() {
    const bgHex = pickerColor.replace('#', '')
    setGeneratingPal(true)
    setPalError('')
    try {
      const res = await apiFetch(`${apiUrl}/api/generate-palette`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ bgHex }),
      })
      if (!res.ok) {
        const body = await res.json().catch(() => ({}))
        throw new Error(body.error || `Error ${res.status}`)
      }
      const data = await res.json()
      if (!data.palette) throw new Error('Respuesta inválida')
      setCustomPalette({ ...data.palette, id: 'custom', label: 'Personalizado' })
      setPalette('custom')
    } catch (err) {
      console.error('[generateCustomPalette]', err)
      setPalError('No se pudo generar la paleta: ' + (err.message || 'error desconocido'))
    } finally {
      setGeneratingPal(false)
    }
  }

  async function generateSlides() {
    if (!editor) { setError('No hay contenido en el editor.'); return }
    const text = extractStructuredText(editor.getJSON()).trim()
    if (text.length < 100) { setError('El sermón parece muy corto. Escribí más contenido primero.'); return }
    setGenerating(true)
    setError('')
    setSlides(null)
    setSlidesTruncated(false)
    revokePresentationUrl()
    try {
      const res = await apiFetch(`${apiUrl}/api/generate-slides`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sermonText: text }),
      })
      if (!res.ok) {
        const body = await res.json().catch(() => ({}))
        throw new Error(body.error || `Error ${res.status}`)
      }
      const data = await res.json()
      if (!Array.isArray(data.slides) || data.slides.length === 0)
        throw new Error('La IA no devolvió diapositivas válidas')
      // Sanear todos los campos por si la IA devuelve nulls o tipos inesperados
      const clean = data.slides.map(s => ({
        title:      String(s.title    || ''),
        subtitle:   s.subtitle ? String(s.subtitle) : undefined,
        points:     Array.isArray(s.points) ? s.points.map(p => String(p || '')).filter(Boolean) : [],
        verse:      s.verse ? String(s.verse) : undefined,
        imageQuery: s.imageQuery ? String(s.imageQuery) : '',
        image:      null, // se completa después, de forma asíncrona, si useImages está activo
      }))
      dispatch({ type: 'SET', slides: clean })
      setEditingIdx(null)
      // El backend avisa si tuvo que cortar el sermón para mandarlo a la IA
      // (sermones muy largos, poco frecuente) — antes esto pasaba en
      // silencio y las diapositivas de la segunda mitad del sermón se
      // generaban sin que la IA la hubiera leído siquiera.
      if (data.truncated) setSlidesTruncated(true)
      // Si el usuario ya activó "fondos con fotos", buscamos automáticamente
      // una para cada diapositiva en cuanto tenemos el set completo.
      if (useImages) fetchImagesForAllSlides(clean)
    } catch (err) {
      console.error('[generateSlides]', err)
      setError('No se pudieron generar las diapositivas: ' + (err.message || 'error desconocido'))
    } finally {
      setGenerating(false)
    }
  }

  // Trunca texto largo antes de dibujarlo — sin esto, un título o punto más
  // largo de lo normal que devuelva la IA (el prompt le pide "breve", pero
  // no lo garantiza) puede desbordarse visualmente y pisar el contenido de
  // abajo, tanto en .pptx como en .jpg.
  function safeText(text, maxLen) {
    if (!text) return ''
    return text.length > maxLen ? text.slice(0, maxLen - 1) + '…' : text
  }

  // Cuando la diapositiva tiene foto de fondo, el texto usa colores claros
  // fijos (no los de la paleta) porque tienen que leerse bien encima de
  // CUALQUIER foto, no solo de un color sólido elegido a propósito.
  function slideColors(slide, pal) {
    if (slide.image) return { title: 'fdf6e3', text: 'f5f0e6', accent: pal.accent, hasImage: true }
    return { title: pal.title, text: pal.text, accent: pal.accent, hasImage: false }
  }

  async function exportPptx() {
    if (!slides) return
    setExporting('pptx')
    setError('')
    try {
      const PptxGenJS = await loadPptxGen()
      if (typeof PptxGenJS !== 'function') throw new Error('pptxgenjs no cargó correctamente')
      const pal  = resolvePalette(palette, customPalette)
      const pres = new PptxGenJS()
      pres.layout = 'LAYOUT_16x9'
      const W = 10, H = 5.625

      slides.forEach((slide, i) => {
        const s = pres.addSlide()
        const c = slideColors(slide, pal)
        if (slide.image && slide.image.dataUri) {
          s.background = { data: slide.image.dataUri }
          // Velo oscuro sobre la foto para que el texto claro siempre sea legible
          s.addShape('rect', { x:0, y:0, w:W, h:H, fill:{ color:'000000', transparency:42 }, line:{color:'000000',width:0} })
        } else {
          s.background = { color: pal.bg }
        }
        s.addShape('rect', { x:0, y:0, w:W, h:0.07, fill:{color:c.accent}, line:{color:c.accent,width:0} })

        if (i === 0) {
          s.addText(safeText(slide.title, 90), { x:0.7, y:1.2, w:8.6, h:2.0, fontSize:38, bold:true, color:c.title, fontFace:'Georgia', align:'center', valign:'middle', wrap:true })
          if (slide.subtitle) s.addText(safeText(slide.subtitle, 90), { x:0.7, y:3.3, w:8.6, h:0.8, fontSize:19, italic:true, color:c.accent, fontFace:'Calibri', align:'center', valign:'middle', wrap:true })
          if (slide.verse)    s.addText(safeText(slide.verse, 140),   { x:1.5, y:4.3, w:7.0, h:0.7, fontSize:12, italic:true, color:c.text,   fontFace:'Calibri', align:'center', valign:'middle', wrap:true })
        } else {
          s.addText(safeText(slide.title, 70), { x:0.5, y:0.2, w:9.0, h:0.9, fontSize:24, bold:true, color:c.title, fontFace:'Georgia', valign:'middle', margin:0, wrap:true })
          s.addShape('rect', { x:0.5, y:1.12, w:1.1, h:0.045, fill:{color:c.accent}, line:{color:c.accent,width:0} })

          if (slide.points.length > 0) {
            const points = slide.points.slice(0, 5)
            const areaH  = slide.verse ? 2.9 : 3.8
            const rowH   = areaH / points.length
            points.forEach((pt, j) => {
              // Truncar puntos muy largos para evitar overflow silencioso en pptx
              const safePt = safeText(pt, 120)
              s.addText([{ text: '  ' + safePt, options: { color:c.text, fontSize:16, bullet:false } }], {
                x:0.65, y:1.25+j*rowH, w:8.65, h:rowH, fontFace:'Calibri', valign:'middle', wrap:true,
              })
              s.addShape('ellipse', { x:0.5, y:1.25+j*rowH+rowH/2-0.06, w:0.12, h:0.12, fill:{color:c.accent}, line:{color:c.accent,width:0} })
            })
          }

          if (slide.verse) {
            s.addShape('rect', { x:0, y:H-0.82, w:W, h:0.82, fill:{color: c.hasImage ? '000000' : pal.verseBg, transparency: c.hasImage ? 30 : 0}, line:{color:pal.verseBg,width:0} })
            s.addText(safeText(slide.verse, 160), { x:0.5, y:H-0.80, w:9.0, h:0.72, fontSize:11, italic:true, color:c.text, fontFace:'Calibri', align:'center', valign:'middle', wrap:true })
          }
          s.addText(String(i), { x:9.4, y:H-0.28, w:0.45, h:0.22, fontSize:8, color:c.accent, fontFace:'Calibri', align:'right', margin:0 })
        }

        // Crédito al fotógrafo — obligatorio para fotos de Unsplash, buena
        // práctica también para Pexels. En diapositivas de contenido va un
        // renglón arriba del numerito de página para que no se pisen.
        if (slide.image) {
          const credit  = `Foto: ${slide.image.photographer || 'Desconocido'} · ${slide.image.source === 'unsplash' ? 'Unsplash' : 'Pexels'}`
          const creditY = i === 0 ? H - 0.26 : H - 0.50
          s.addText(safeText(credit, 60), { x:4.8, y:creditY, w:5.0, h:0.22, fontSize:7, color:'ffffff', fontFace:'Calibri', align:'right', margin:0 })
        }
      })
      await pres.writeFile({ fileName: 'sermon-diapositivas.pptx' })
    } catch (err) {
      console.error('[exportPptx]', err)
      setError('Error generando PowerPoint: ' + (err.message || 'error desconocido'))
    } finally {
      setExporting('')
    }
  }

  // Carga una imagen desde un data URI (nunca "mancha" el canvas porque es
  // mismo-origen, a diferencia de hotlinkear la foto directo desde Unsplash/
  // Pexels — por eso el .jpg usa dataUri en vez de la url original).
  function loadImage(src) {
    return new Promise((resolve, reject) => {
      const img = new Image()
      img.onload  = () => resolve(img)
      img.onerror = reject
      img.src = src
    })
  }

  // Dibuja la imagen cubriendo todo el canvas (equivalente a background-size:cover)
  function drawCoverImage(ctx, img, W, H) {
    const scale = Math.max(W / img.width, H / img.height)
    const dw = img.width * scale, dh = img.height * scale
    const dx = (W - dw) / 2, dy = (H - dh) / 2
    ctx.drawImage(img, dx, dy, dw, dh)
  }

  async function exportJpg() {
    if (!slides) return
    setExporting('jpg')
    setError('')
    const pal = resolvePalette(palette, customPalette)
    try {
      const blobs = []
      for (let i = 0; i < slides.length; i++) {
        const slide   = slides[i]
        const c       = slideColors(slide, pal)
        const canvas  = document.createElement('canvas')
        const DPR     = 2
        canvas.width  = 1280 * DPR
        canvas.height = 720  * DPR
        const ctx = canvas.getContext('2d')
        ctx.scale(DPR, DPR)
        const W = 1280, H = 720

        if (slide.image && slide.image.dataUri) {
          try {
            const img = await loadImage(slide.image.dataUri)
            drawCoverImage(ctx, img, W, H)
          } catch (err) {
            console.error('[exportJpg] no se pudo cargar la foto, uso color sólido', err)
            ctx.fillStyle = '#' + pal.bg; ctx.fillRect(0, 0, W, H)
          }
          // Velo oscuro para que el texto claro siempre sea legible encima de la foto
          ctx.fillStyle = 'rgba(0,0,0,0.42)'; ctx.fillRect(0, 0, W, H)
        } else {
          ctx.fillStyle = '#' + pal.bg;  ctx.fillRect(0, 0, W, H)
        }
        ctx.fillStyle = '#' + c.accent; ctx.fillRect(0, 0, W, 8)

        if (i === 0) {
          ctx.fillStyle = '#' + c.title
          ctx.font = 'bold 54px Georgia, serif'
          ctx.textAlign = 'center'
          const tb = drawWrappedText(ctx, safeText(slide.title, 90), W/2, 270, 940, 66)
          if (slide.subtitle) {
            ctx.fillStyle = '#' + c.accent
            ctx.font = 'italic 26px Calibri, sans-serif'
            drawWrappedText(ctx, safeText(slide.subtitle, 90), W/2, tb + 50, 860, 32)
          }
          if (slide.verse) {
            ctx.fillStyle = '#' + c.text
            ctx.font = 'italic 17px Calibri, sans-serif'
            drawWrappedText(ctx, safeText(slide.verse, 140), W/2, 575, 820, 22)
          }
        } else {
          ctx.fillStyle = '#' + c.title
          ctx.font = 'bold 36px Georgia, serif'
          ctx.textAlign = 'left'
          drawWrappedText(ctx, safeText(slide.title, 70), 64, 82, W - 100, 44)
          ctx.fillStyle = '#' + c.accent
          ctx.fillRect(64, 106, 140, 4)

          if (slide.points.length > 0) {
            const points  = slide.points.slice(0, 5)
            const verseH  = slide.verse ? 90 : 0
            const areaTop = 148
            const areaBot = H - verseH - 24
            const rowH    = (areaBot - areaTop) / points.length
            ctx.font = '20px Calibri, sans-serif'
            points.forEach((pt, j) => {
              const midY = areaTop + j * rowH + rowH / 2
              ctx.fillStyle = '#' + c.accent
              ctx.beginPath(); ctx.arc(72, midY, 5, 0, Math.PI * 2); ctx.fill()
              ctx.fillStyle = '#' + c.text
              ctx.textAlign = 'left'
              drawWrappedText(ctx, safeText(pt, 120), 90, midY - 10, W - 130, 26)
            })
          }
          if (slide.verse) {
            ctx.fillStyle = c.hasImage ? 'rgba(0,0,0,0.35)' : hexWithAlpha(pal.accent, 0.18)
            ctx.fillRect(0, H - 84, W, 84)
            ctx.fillStyle = '#' + c.text
            ctx.font = 'italic 15px Calibri, sans-serif'
            ctx.textAlign = 'center'
            drawWrappedText(ctx, safeText(slide.verse, 160), W/2, H - 50, W - 100, 20)
          }
          ctx.fillStyle = '#' + c.accent
          ctx.font = '13px Calibri, sans-serif'
          ctx.textAlign = 'right'
          ctx.fillText(String(i), W - 24, H - 14)
        }

        // Crédito al fotógrafo — obligatorio para fotos de Unsplash. En
        // diapositivas de contenido va un renglón arriba del numerito de
        // página para que no se pisen.
        if (slide.image) {
          ctx.fillStyle = 'rgba(255,255,255,0.8)'
          ctx.font = '11px Calibri, sans-serif'
          ctx.textAlign = 'right'
          const credit  = `Foto: ${slide.image.photographer || 'Desconocido'} · ${slide.image.source === 'unsplash' ? 'Unsplash' : 'Pexels'}`
          const creditY = i === 0 ? H - 12 : H - 30
          ctx.fillText(safeText(credit, 60), W - 14, creditY)
        }

        const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', 0.93))
        blobs.push({ blob, name: `sermon-slide-${String(i+1).padStart(2,'0')}.jpg` })
      }

      if (blobs.length === 1) {
        downloadBlob(blobs[0].blob, blobs[0].name)
      } else {
        try {
          const JSZip = await loadJSZip()
          const zip = new JSZip()
          blobs.forEach(({ blob, name }) => zip.file(name, blob))
          const zipBlob = await zip.generateAsync({ type: 'blob' })
          downloadBlob(zipBlob, 'sermon-diapositivas.zip')
        } catch {
          for (const { blob, name } of blobs) {
            downloadBlob(blob, name)
            await new Promise(r => setTimeout(r, 350))
          }
        }
      }
    } catch (err) {
      console.error('[exportJpg]', err)
      setError('Error exportando imágenes: ' + (err.message || 'error desconocido'))
    } finally {
      setExporting('')
    }
  }

  // ── Helpers canvas ──────────────────────────────────────────────────────────
  function drawWrappedText(ctx, text, x, y, maxWidth, lineHeight) {
    if (!text) return y
    const words = text.split(' ')
    let line = '', curY = y
    for (let n = 0; n < words.length; n++) {
      const test = line + words[n] + ' '
      if (ctx.measureText(test).width > maxWidth && n > 0) {
        ctx.fillText(line.trimEnd(), x, curY)
        line = words[n] + ' '
        curY += lineHeight
      } else {
        line = test
      }
    }
    if (line.trim()) ctx.fillText(line.trimEnd(), x, curY)
    return curY + lineHeight
  }

  function hexWithAlpha(hex, alpha) {
    const r = parseInt(hex.slice(0,2),16)
    const g = parseInt(hex.slice(2,4),16)
    const b = parseInt(hex.slice(4,6),16)
    return `rgba(${r},${g},${b},${alpha})`
  }

  function downloadBlob(blob, filename) {
    const url  = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url; link.download = filename
    document.body.appendChild(link); link.click(); document.body.removeChild(link)
    setTimeout(() => URL.revokeObjectURL(url), 15000)
  }

  const presentationHtml = useMemo(
    () => slides ? buildPresentationHTML(slides, palette, customPalette) : null,
    [slides, palette, customPalette]
  )

  function openPresentation() {
    if (!presentationHtml) return
    revokePresentationUrl()
    const blob = new Blob([presentationHtml], { type: 'text/html;charset=utf-8' })
    const url  = URL.createObjectURL(blob)
    presentationUrlRef.current = url
    const win = window.open(url, '_blank', 'width=1280,height=720,menubar=no,toolbar=no,location=no,status=no')
    if (!win || win.closed || typeof win.closed === 'undefined') {
      setError('El navegador bloqueó la ventana. Se descargará el archivo HTML — abrilo y tocá el botón de pantalla completa dentro de la presentación (esquina superior).')
      downloadBlob(blob, 'presentacion-sermon.html')
      revokePresentationUrl()
    } else {
      win.addEventListener('pagehide', revokePresentationUrl)
    }
  }

  const pal = resolvePalette(palette, customPalette)

  return (
    <div style={{ marginTop: 6 }}>

      {/* ── Selector de paleta ── */}
      <div style={{ marginBottom: 10 }}>
        <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)', marginBottom: 6, fontWeight: 600 }}>
          COLOR DE FONDO
        </div>

        {/* Paletas predefinidas */}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5, marginBottom: 8 }}>
          {PRESET_PALETTES.map(p => (
            <button aria-label={p.label} key={p.id} onClick={() => { setPalette(p.id); setCustomPalette(null); setPalError('') }} title={p.label} style={{
              width: 26, height: 26, borderRadius: 5, cursor: 'pointer',
              background: '#' + p.bg,
              border: palette === p.id && palette !== 'custom' ? '2px solid var(--accent)' : '2px solid transparent',
              outline: palette === p.id && palette !== 'custom' ? '1px solid var(--accent)' : 'none',
              transition: 'all 0.15s', flexShrink: 0,
            }} />
          ))}
        </div>

        {/* Separador */}
        <div style={{ fontSize: '0.65rem', color: 'var(--text-faint)', marginBottom: 6, display: 'flex', alignItems: 'center', gap: 6 }}>
          <div style={{ flex: 1, height: 1, background: 'var(--btn-border)' }} />
          o elegí tu propio color
          <div style={{ flex: 1, height: 1, background: 'var(--btn-border)' }} />
        </div>

        {/* Color picker + botón IA */}
        <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
          {/* Swatch que abre el picker nativo */}
          <div style={{ position: 'relative', flexShrink: 0 }}>
            <input
              type="color"
              value={pickerColor}
              onChange={e => { setPickerColor(e.target.value); setPalError('') }}
              style={{
                position: 'absolute', inset: 0, opacity: 0,
                width: '100%', height: '100%', cursor: 'pointer', border: 'none', padding: 0,
              }}
              title="Elegir color de fondo"
            />
            <div style={{
              width: 36, height: 36, borderRadius: 6,
              background: pickerColor,
              border: palette === 'custom' ? '2px solid var(--accent)' : '2px solid var(--btn-border)',
              pointerEvents: 'none',
            }} />
          </div>

          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: '0.65rem', color: 'var(--text-faint)', marginBottom: 3 }}>
              {pickerColor.toUpperCase()}
              {palette === 'custom' && customPalette && (
                <span style={{ marginLeft: 6, color: 'var(--accent)' }}>· paleta personalizada ✓</span>
              )}
            </div>
            <button
              onClick={generateCustomPalette}
              disabled={generatingPal}
              style={{
                width: '100%', padding: '5px 8px', fontSize: '0.7rem', fontWeight: 600,
                background: generatingPal ? 'var(--btn-bg)' : 'var(--btn-bg)',
                border: '1px solid var(--accent)', borderRadius: 5,
                color: generatingPal ? 'var(--text-faint)' : 'var(--accent)',
                cursor: generatingPal ? 'not-allowed' : 'pointer',
                display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 4,
                transition: 'all 0.15s',
              }}
            >
              {generatingPal ? <><IconLoader /> Calculando...</> : '✦ Generar paleta con IA'}
            </button>
          </div>
        </div>

        {palError && (
          <p style={{ fontSize: '0.68rem', color: '#f87171', margin: '5px 0 0 0' }}>{palError}</p>
        )}

        {/* Preview mini de la paleta activa */}
        {palette === 'custom' && customPalette && (
          <div style={{ display: 'flex', gap: 4, marginTop: 6 }}>
            {['bg','title','text','accent','verseBg'].map(k => (
              <div key={k} title={k} style={{
                flex: 1, height: 10, borderRadius: 3,
                background: '#' + customPalette[k],
                border: '1px solid rgba(255,255,255,0.1)',
              }} />
            ))}
          </div>
        )}
      </div>

      {/* ── Fondos con fotos reales ── */}
      <div style={{
        marginBottom: 10, padding: '8px 10px', borderRadius: 7,
        background: 'var(--bg-main)', border: '1px solid var(--btn-border)',
      }}>
        <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
          <input
            type="checkbox"
            checked={useImages}
            onChange={toggleUseImages}
            style={{ width: 15, height: 15, cursor: 'pointer', accentColor: 'var(--accent)', flexShrink: 0 }}
          />
          <span style={{ flex: 1 }}>
            <span style={{ fontSize: '0.74rem', fontWeight: 700, color: 'var(--text)', display: 'block' }}>
              🖼️ Fondos con fotos reales
            </span>
            <span style={{ fontSize: '0.64rem', color: 'var(--text-faint)', lineHeight: 1.3 }}>
              La IA sugiere qué buscar y se usa una foto real de Unsplash/Pexels en vez del color sólido
            </span>
          </span>
        </label>
      </div>

      {/* Botón generar */}
      {!slides && (
        <button onClick={generateSlides} disabled={generating} style={{
          width: '100%', padding: '8px 0', fontSize: '0.78rem', fontWeight: 700,
          background: generating ? 'var(--btn-bg)' : 'var(--accent)',
          border: '1px solid var(--accent)', borderRadius: 6,
          color: generating ? 'var(--text-muted)' : '#fff',
          cursor: generating ? 'not-allowed' : 'pointer',
          display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6,
          transition: 'all 0.15s',
        }}>
          {generating ? <><IconLoader /> Analizando sermón...</> : <><IconSlides /> Generar diapositivas con IA</>}
        </button>
      )}

      {error && (
        <p style={{ fontSize: '0.72rem', color: '#f87171', margin: '6px 0 0 0', lineHeight: 1.4 }}>{error}</p>
      )}

      {slides && (
        <div style={{ marginTop: 4 }}>

          {slidesTruncated && (
            <p style={{
              fontSize: '0.68rem', color: '#f59e0b', margin: '0 0 6px 0', lineHeight: 1.4,
              background: 'rgba(245,158,11,0.1)', border: '1px solid rgba(245,158,11,0.3)',
              borderRadius: 6, padding: '5px 8px',
            }}>
              ⚠️ El sermón es muy largo — se usaron los primeros ~20.000 caracteres para generar
              estas diapositivas, puede que falte cubrir el final.
            </p>
          )}

          {/* ── Editor de slides ── */}
          <div style={{ marginBottom: 6 }}>

            {/* ── MODO LISTA: cuando no hay slide abierta ── */}
            {editingIdx === null && (
              <>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 5 }}>
                  <span style={{ fontSize: '0.68rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                    {slides.length} diapositiva{slides.length !== 1 ? 's' : ''}
                  </span>
                  <div style={{ display: 'flex', gap: 4, alignItems: 'center' }}>
                    <button aria-label="Deshacer" onClick={() => dispatch({ type: 'UNDO' })} disabled={!canUndo}
                      title="Deshacer" style={{
                        padding: '3px 7px', fontSize: '0.7rem', borderRadius: 4,
                        cursor: canUndo ? 'pointer' : 'default',
                        background: 'var(--btn-bg)', border: '1px solid var(--btn-border)',
                        color: 'var(--text-muted)', opacity: canUndo ? 1 : 0.35,
                      }}>↩</button>
                    <button aria-label="Rehacer" onClick={() => dispatch({ type: 'REDO' })} disabled={!canRedo}
                      title="Rehacer" style={{
                        padding: '3px 7px', fontSize: '0.7rem', borderRadius: 4,
                        cursor: canRedo ? 'pointer' : 'default',
                        background: 'var(--btn-bg)', border: '1px solid var(--btn-border)',
                        color: 'var(--text-muted)', opacity: canRedo ? 1 : 0.35,
                      }}>↪</button>
                    <button
                      onClick={() => {
                        const newSlide = { title: 'Nueva diapositiva', points: ['Punto 1'], verse: '', imageQuery: '', image: null }
                        setSlides(prev => [...prev, newSlide])
                        setEditingIdx(slides.length)
                      }}
                      style={{
                        display: 'flex', alignItems: 'center', gap: 3,
                        padding: '3px 8px', fontSize: '0.68rem', fontWeight: 600,
                        background: 'var(--btn-bg)', border: '1px solid var(--btn-border)',
                        borderRadius: 4, color: 'var(--accent)', cursor: 'pointer',
                      }}
                    >+ Agregar</button>
                  </div>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: 4, maxHeight: 340, overflowY: 'auto', paddingRight: 2 }}>
                  {slides.map((slide, idx) => (
                    <div key={idx} style={{
                      background: 'var(--bg-main)', border: '1px solid var(--btn-border)',
                      borderRadius: 7, overflow: 'hidden',
                    }}>
                      <div
                        style={{ display: 'flex', alignItems: 'center', gap: 5, padding: '7px 8px', cursor: 'pointer' }}
                        onClick={() => setEditingIdx(idx)}
                      >
                        <span style={{
                          fontSize: '0.6rem', fontWeight: 700, color: 'var(--accent)',
                          background: 'var(--btn-bg)', border: '1px solid var(--btn-border)',
                          borderRadius: 3, padding: '1px 5px', flexShrink: 0,
                        }}>{idx + 1}</span>
                        <span style={{
                          flex: 1, fontSize: '0.74rem', fontWeight: 600, color: 'var(--text)',
                          whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', minWidth: 0,
                        }}>{slide.title || 'Sin título'}</span>
                        {slide.image && <span title="Tiene foto de fondo" style={{ fontSize: '0.7rem', flexShrink: 0 }}>🖼️</span>}
                        {imageLoadingIdx.has(idx) && <span style={{ flexShrink: 0 }}><IconLoader /></span>}
                        <div style={{ display: 'flex', gap: 2, flexShrink: 0 }} onClick={e => e.stopPropagation()}>
                          <button aria-label="Subir" onClick={() => {
                            if (idx === 0) return
                            setSlides(prev => { const s=[...prev];[s[idx-1],s[idx]]=[s[idx],s[idx-1]];return s })
                          }} disabled={idx===0} title="Subir" style={{
                            padding:'2px 5px',fontSize:'0.65rem',borderRadius:3,cursor:'pointer',
                            background:'transparent',border:'1px solid transparent',
                            color:'var(--text-faint)',opacity:idx===0?0.3:1,
                          }}>↑</button>
                          <button aria-label="Bajar" onClick={() => {
                            if (idx===slides.length-1) return
                            setSlides(prev => { const s=[...prev];[s[idx],s[idx+1]]=[s[idx+1],s[idx]];return s })
                          }} disabled={idx===slides.length-1} title="Bajar" style={{
                            padding:'2px 5px',fontSize:'0.65rem',borderRadius:3,cursor:'pointer',
                            background:'transparent',border:'1px solid transparent',
                            color:'var(--text-faint)',opacity:idx===slides.length-1?0.3:1,
                          }}>↓</button>
                          <button aria-label="Eliminar" onClick={() => {
                            if (slides.length<=1) return
                            setSlides(prev => prev.filter((_,i)=>i!==idx))
                          }} title="Eliminar" style={{
                            padding:'2px 5px',fontSize:'0.65rem',borderRadius:3,cursor:'pointer',
                            background:'transparent',border:'1px solid transparent',
                            color:'var(--text-faint)',transition:'color 0.15s',
                          }}
                            onMouseEnter={e=>e.currentTarget.style.color='#f87171'}
                            onMouseLeave={e=>e.currentTarget.style.color='var(--text-faint)'}
                          >✕</button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </>
            )}

            {/* ── MODO EDITOR: slide abierta ocupa todo el espacio ── */}
            {editingIdx !== null && slides[editingIdx] && (() => {
              const slide = slides[editingIdx]
              const idx   = editingIdx
              return (
                <div>
                  {/* Cabecera con volver */}
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 8 }}>
                    <button
                      onClick={() => setEditingIdx(null)}
                      style={{
                        display: 'flex', alignItems: 'center', gap: 4,
                        padding: '3px 8px', fontSize: '0.7rem', fontWeight: 600,
                        background: 'var(--btn-bg)', border: '1px solid var(--btn-border)',
                        borderRadius: 4, color: 'var(--text-muted)', cursor: 'pointer',
                      }}
                    >‹ Lista</button>
                    <span style={{
                      flex: 1, fontSize: '0.72rem', fontWeight: 700, color: 'var(--accent)',
                      whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis',
                    }}>
                      [{idx + 1}] {slide.title || 'Sin título'}
                    </span>
                    <div style={{ display: 'flex', gap: 3 }}>
                      <button aria-label="Deshacer" onClick={() => dispatch({ type: 'UNDO' })} disabled={!canUndo}
                        title="Deshacer" style={{
                          padding:'2px 6px',fontSize:'0.7rem',borderRadius:3,
                          cursor:canUndo?'pointer':'default',
                          background:'var(--btn-bg)',border:'1px solid var(--btn-border)',
                          color:'var(--text-muted)',opacity:canUndo?1:0.35,
                        }}>↩</button>
                      <button aria-label="Rehacer" onClick={() => dispatch({ type: 'REDO' })} disabled={!canRedo}
                        title="Rehacer" style={{
                          padding:'2px 6px',fontSize:'0.7rem',borderRadius:3,
                          cursor:canRedo?'pointer':'default',
                          background:'var(--btn-bg)',border:'1px solid var(--btn-border)',
                          color:'var(--text-muted)',opacity:canRedo?1:0.35,
                        }}>↪</button>
                    </div>
                  </div>

                  {/* Campos de edición — scroll completo */}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>

                    {/* Título */}
                    <div>
                      <label style={{ fontSize: '0.62rem', color: 'var(--text-faint)', fontWeight: 600, display: 'block', marginBottom: 3 }}>TÍTULO</label>
                      <input value={slide.title} onChange={e => updateSlide(idx, { title: e.target.value })}
                        style={{ width:'100%', padding:'5px 8px', fontSize:'0.76rem',
                          background:'var(--bg-panel)', border:'1px solid var(--btn-border)',
                          borderRadius:5, color:'var(--text)', outline:'none', boxSizing:'border-box' }}
                        onFocus={e=>e.target.style.borderColor='var(--accent)'}
                        onBlur={e=>e.target.style.borderColor='var(--btn-border)'} />
                    </div>

                    {/* Subtítulo — solo slide 0 */}
                    {idx === 0 && (
                      <div>
                        <label style={{ fontSize: '0.62rem', color: 'var(--text-faint)', fontWeight: 600, display: 'block', marginBottom: 3 }}>SUBTÍTULO</label>
                        <input value={slide.subtitle || ''} onChange={e => updateSlide(idx, { subtitle: e.target.value })}
                          placeholder="Opcional"
                          style={{ width:'100%', padding:'5px 8px', fontSize:'0.76rem',
                            background:'var(--bg-panel)', border:'1px solid var(--btn-border)',
                            borderRadius:5, color:'var(--text)', outline:'none', boxSizing:'border-box' }}
                          onFocus={e=>e.target.style.borderColor='var(--accent)'}
                          onBlur={e=>e.target.style.borderColor='var(--btn-border)'} />
                      </div>
                    )}

                    {/* Puntos — solo slides de contenido */}
                    {idx > 0 && (
                      <div>
                        <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:4 }}>
                          <label style={{ fontSize:'0.62rem', color:'var(--text-faint)', fontWeight:600 }}>PUNTOS</label>
                          <button onClick={() => addSlidePoint(idx)} style={{
                            fontSize:'0.62rem', padding:'2px 6px',
                            background:'var(--btn-bg)', border:'1px solid var(--btn-border)',
                            borderRadius:3, color:'var(--accent)', cursor:'pointer',
                          }}>+ punto</button>
                        </div>
                        <div style={{ display:'flex', flexDirection:'column', gap:5 }}>
                          {(slide.points || []).map((pt, pi) => (
                            <div key={pi} style={{ display:'flex', gap:5, alignItems:'center' }}>
                              <span style={{ width:5, height:5, borderRadius:'50%', background:'var(--accent)', flexShrink:0 }} />
                              <input value={pt} onChange={e => updateSlidePoint(idx, pi, e.target.value)}
                                style={{ flex:1, padding:'5px 8px', fontSize:'0.73rem',
                                  background:'var(--bg-panel)', border:'1px solid var(--btn-border)',
                                  borderRadius:4, color:'var(--text)', outline:'none' }}
                                onFocus={e=>e.target.style.borderColor='var(--accent)'}
                                onBlur={e=>e.target.style.borderColor='var(--btn-border)'} />
                              <button aria-label="Quitar" onClick={() => removeSlidePoint(idx, pi)} style={{
                                padding:'3px 6px', fontSize:'0.65rem', flexShrink:0,
                                background:'transparent', border:'1px solid transparent',
                                borderRadius:3, color:'var(--text-faint)', cursor:'pointer',
                              }}
                                onMouseEnter={e=>e.currentTarget.style.color='#f87171'}
                                onMouseLeave={e=>e.currentTarget.style.color='var(--text-faint)'}
                              >✕</button>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Versículo */}
                    <div>
                      <label style={{ fontSize:'0.62rem', color:'var(--text-faint)', fontWeight:600, display:'block', marginBottom:3 }}>VERSÍCULO</label>
                      <input value={slide.verse || ''} onChange={e => updateSlide(idx, { verse: e.target.value })}
                        placeholder="Ej: Juan 3:16 — Porque de tal manera..."
                        style={{ width:'100%', padding:'5px 8px', fontSize:'0.73rem',
                          background:'var(--bg-panel)', border:'1px solid var(--btn-border)',
                          borderRadius:5, color:'var(--text)', outline:'none', boxSizing:'border-box' }}
                        onFocus={e=>e.target.style.borderColor='var(--accent)'}
                        onBlur={e=>e.target.style.borderColor='var(--btn-border)'} />
                    </div>

                    {/* Fondo con foto */}
                    <SlideImageEditor
                      slide={slide}
                      idx={idx}
                      loading={imageLoadingIdx.has(idx)}
                      onSearch={query => { updateSlide(idx, { imageQuery: query }); fetchImageForSlide(idx, query) }}
                      onRemove={() => removeSlideImage(idx)}
                    />

                    {/* Navegación entre slides */}
                    <div style={{ display:'flex', justifyContent:'space-between', paddingTop:4, borderTop:'1px solid var(--btn-border)' }}>
                      <button onClick={() => setEditingIdx(i => Math.max(0, i - 1))} disabled={idx===0}
                        style={{ padding:'4px 10px', fontSize:'0.7rem', borderRadius:4, cursor:idx===0?'default':'pointer',
                          background:'var(--btn-bg)', border:'1px solid var(--btn-border)',
                          color:'var(--text-muted)', opacity:idx===0?0.35:1 }}>‹ Anterior</button>
                      <span style={{ fontSize:'0.65rem', color:'var(--text-faint)', alignSelf:'center' }}>
                        {idx + 1} / {slides.length}
                      </span>
                      <button onClick={() => setEditingIdx(i => Math.min(slides.length - 1, i + 1))} disabled={idx===slides.length-1}
                        style={{ padding:'4px 10px', fontSize:'0.7rem', borderRadius:4, cursor:idx===slides.length-1?'default':'pointer',
                          background:'var(--btn-bg)', border:'1px solid var(--btn-border)',
                          color:'var(--text-muted)', opacity:idx===slides.length-1?0.35:1 }}>Siguiente ›</button>
                    </div>

                  </div>
                </div>
              )
            })()}
          </div>

          {/* Presentar */}
          <button onClick={openPresentation} style={{
            width: '100%', padding: '8px 0', fontSize: '0.78rem', fontWeight: 700,
            background: 'var(--accent)', border: '1px solid var(--accent)',
            borderRadius: 6, color: '#fff', cursor: 'pointer',
            display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6,
            marginBottom: 3, transition: 'opacity 0.15s',
          }}>
            <IconCast /> Abrir presentación en pantalla completa
          </button>
          <p style={{
            margin: '0 0 6px', fontSize: '0.62rem', color: 'var(--text-faint)',
            lineHeight: 1.4, fontStyle: 'italic', textAlign: 'center',
          }}>
            Se abre en una ventana nueva — desde ahí, castealo o proyectalo con la
            función de tu dispositivo (Cast en Android, AirPlay en iPad), según lo
            que tengas disponible.
          </p>

          {/* Descarga */}
          <div style={{ display: 'flex', gap: 5 }}>
            <button onClick={exportPptx} disabled={!!exporting} style={{
              flex: 1, padding: '6px 0', fontSize: '0.72rem', fontWeight: 700,
              background: 'var(--btn-bg)', border: '1px solid var(--btn-border)',
              borderRadius: 5, color: 'var(--text-muted)', cursor: 'pointer',
              display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 4,
              opacity: exporting === 'jpg' ? 0.5 : 1,
            }}>
              {exporting === 'pptx' ? <IconLoader /> : <IconDownload />} .pptx
            </button>
            <button onClick={exportJpg} disabled={!!exporting} style={{
              flex: 1, padding: '6px 0', fontSize: '0.72rem', fontWeight: 700,
              background: 'var(--btn-bg)', border: '1px solid var(--btn-border)',
              borderRadius: 5, color: 'var(--text-muted)', cursor: 'pointer',
              display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 4,
              opacity: exporting === 'pptx' ? 0.5 : 1,
            }}>
              {exporting === 'jpg' ? <IconLoader /> : <IconImage />} JPG
            </button>
          </div>

          {/* Regenerar con confirmación */}
          {confirmRegen ? (
            <div style={{ display: 'flex', gap: 5, marginTop: 6 }}>
              <button onClick={() => { setConfirmRegen(false); dispatch({ type: 'SET', slides: null }); setEditingIdx(null); setError('') }} style={{
                flex: 1, padding: '5px 0', fontSize: '0.7rem', fontWeight: 700,
                background: '#f87171', border: 'none', borderRadius: 5, color: '#fff', cursor: 'pointer',
              }}>Sí, regenerar</button>
              <button onClick={() => setConfirmRegen(false)} style={{
                flex: 1, padding: '5px 0', fontSize: '0.7rem',
                background: 'var(--btn-bg)', border: '1px solid var(--btn-border)',
                borderRadius: 5, color: 'var(--text-muted)', cursor: 'pointer',
              }}>Cancelar</button>
            </div>
          ) : (
            <button onClick={() => setConfirmRegen(true)} style={{
              width: '100%', marginTop: 6, padding: '5px 0', fontSize: '0.7rem',
              background: 'transparent', border: '1px solid var(--btn-border)',
              borderRadius: 5, color: 'var(--text-faint)', cursor: 'pointer',
            }}>↺ Regenerar</button>
          )}

        </div>
      )}
    </div>
  )
}

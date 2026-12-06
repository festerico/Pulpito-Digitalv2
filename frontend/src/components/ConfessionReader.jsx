import { useDialog } from '../hooks/useDialog'
import { useState, useEffect, useRef, useCallback } from 'react'
import {
  getDocList, getDocumentForReading, DOC_HISTORY,
  getCachedTranslationsForDoc, getConfessionTranslation,
} from '../services/confessions'

/**
 * Lector completo de un documento confesional — scroll continuo (todo el
 * texto en una sola página, uno debajo del otro), con un índice lateral
 * que salta al punto correspondiente en vez de paginar ítem por ítem.
 *
 * Traducción on-demand + caché, igual que el resto de la app, pero ahora
 * por ítem: cada pregunta/artículo tiene su propio estado de traducción,
 * y el índice muestra la versión traducida apenas está disponible (antes
 * quedaba en inglés para siempre en el índice, aunque el cuerpo ya se
 * hubiera traducido — bug corregido acá).
 *
 * No implementa marcado ni resaltado todavía — eso queda para después.
 */
export default function ConfessionReader({ onClose, isMobile, initialDoc }) {
  const dialogRef = useDialog({ onClose, label: 'Lector de confesiones y catecismos' })
  const [docList] = useState(() => getDocList())
  const [activeDoc, setActiveDoc] = useState(initialDoc || docList[0]?.slug || null)
  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(true)
  const [showIndex, setShowIndex] = useState(false)
  const [showInfo, setShowInfo] = useState(false) // reseña histórica del documento activo
  const [translations, setTranslations] = useState({}) // { [itemKey]: {question,answer} | 'loading' | 'error' }

  const itemRefs = useRef({}) // { [itemKey]: HTMLElement }
  const pendingScrollKey = useRef(null) // ítem al que hay que saltar apenas termine de renderizar

  function keyOf(item) { return `${item.doc}-${item.id}` }

  useEffect(() => {
    if (!activeDoc) return
    let cancelled = false
    setLoading(true)
    setTranslations({})
    setShowInfo(false)
    itemRefs.current = {}

    getDocumentForReading(activeDoc)
      .then(async result => {
        if (cancelled) return
        const loadedItems = result?.items || []
        setItems(loadedItems)
        setLoading(false)
        // Traer de una sola vez todas las traducciones ya cacheadas de este
        // documento, para que el índice arranque mostrando español donde
        // ya haya traducción — sin esto, el índice siempre arrancaba en
        // inglés hasta que abrías cada ítem uno por uno.
        try {
          const cachedMap = await getCachedTranslationsForDoc(activeDoc)
          if (cancelled) return
          const initial = {}
          for (const item of loadedItems) {
            const cached = cachedMap[item.id]
            if (cached) initial[keyOf(item)] = cached
          }
          setTranslations(t => ({ ...initial, ...t }))
        } catch {
          // sin caché disponible ahora — no bloquea la lectura, solo queda en inglés
        }
      })
      .catch(() => { if (!cancelled) { setItems([]); setLoading(false) } })

    return () => { cancelled = true }
  }, [activeDoc])

  // Saltar al ítem pendiente una vez que ya renderizaron todos los refs.
  useEffect(() => {
    if (!pendingScrollKey.current) return
    const el = itemRefs.current[pendingScrollKey.current]
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' })
      pendingScrollKey.current = null
    }
  }, [items])

  const jumpTo = useCallback((item) => {
    const key = keyOf(item)
    const el = itemRefs.current[key]
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' })
    } else {
      pendingScrollKey.current = key
    }
    if (isMobile) setShowIndex(false)
  }, [isMobile])

  async function handleTranslate(item) {
    const key = keyOf(item)
    setTranslations(t => ({ ...t, [key]: 'loading' }))
    try {
      const translated = await getConfessionTranslation(item.doc, item.id, item.question, item.answer, item.title)
      setTranslations(t => ({ ...t, [key]: translated }))
    } catch {
      setTranslations(t => ({ ...t, [key]: 'error' }))
    }
  }

  function displayLabel(item, t) {
    const isEs = t && t !== 'loading' && t !== 'error'
    if (!item.title) return item.labelPrefix || item.label
    const shownTitle = isEs && t.title ? t.title : item.title
    return `${item.labelPrefix} — ${shownTitle}`
  }

  return (
    <div ref={dialogRef} style={{
      position: 'fixed', inset: 0, zIndex: 200,
      background: 'var(--bg-main)', display: 'flex', flexDirection: 'column',
    }}>
      {/* Header */}
      <div style={{
        display: 'flex', alignItems: 'center', gap: 8, padding: '10px 12px',
        borderBottom: '1px solid var(--border)', flexShrink: 0,
      }}>
        <select
          value={activeDoc || ''}
          onChange={e => setActiveDoc(e.target.value)}
          style={{
            flex: 1, padding: '6px 8px', borderRadius: 6, fontSize: '0.85rem',
            background: 'var(--btn-bg)', color: 'var(--text-main)', border: '1px solid var(--border)',
          }}
        >
          {docList.map(d => <option key={d.slug} value={d.slug}>{d.name}</option>)}
        </select>
        <button aria-label="Sobre este documento"
          onClick={() => setShowInfo(true)}
          title="Sobre este documento"
          style={{
            width: 30, flexShrink: 0, borderRadius: 6, border: '1px solid var(--border)',
            background: 'var(--btn-bg)', color: 'var(--text-muted)', cursor: 'pointer',
            fontSize: '0.75rem', fontWeight: 700, fontStyle: 'italic', fontFamily: 'var(--font-serif)',
          }}
        >i</button>
        <button
          onClick={() => setShowIndex(s => !s)}
          title="Índice"
          style={{
            padding: '6px 10px', borderRadius: 6, border: '1px solid var(--border)',
            background: showIndex ? 'var(--accent)' : 'var(--btn-bg)',
            color: showIndex ? '#fff' : 'var(--text-main)', cursor: 'pointer', fontSize: '0.85rem',
          }}
        >☰ Índice</button>
        <button
          onClick={onClose}
          style={{
            padding: '6px 10px', borderRadius: 6, border: '1px solid var(--border)',
            background: 'var(--btn-bg)', color: 'var(--text-main)', cursor: 'pointer', fontSize: '0.85rem',
          }}
        >✕ Cerrar</button>
      </div>

      <div style={{ flex: 1, display: 'flex', overflow: 'hidden', position: 'relative' }}>
        {/* Índice — panel lateral en desktop, superpuesto en mobile */}
        {showIndex && (
          <div style={{
            width: isMobile ? '100%' : 280, flexShrink: 0,
            position: isMobile ? 'absolute' : 'static', inset: isMobile ? 0 : 'auto', zIndex: 5,
            background: 'var(--bg-main)', borderRight: isMobile ? 'none' : '1px solid var(--border)',
            overflowY: 'auto', padding: 8,
          }}>
            {items.map(it => {
              const t = translations[keyOf(it)]
              const isEs = t && t !== 'loading' && t !== 'error'
              const previewQuestion = isEs ? t.question : it.question
              return (
                <button
                  key={keyOf(it)}
                  onClick={() => jumpTo(it)}
                  style={{
                    display: 'block', width: '100%', textAlign: 'left', padding: '6px 8px',
                    borderRadius: 5, border: 'none', cursor: 'pointer', marginBottom: 2,
                    background: 'transparent', color: 'var(--text-main)', fontSize: '0.78rem',
                  }}
                >
                  {displayLabel(it, t)}{previewQuestion ? ` — ${previewQuestion.slice(0, 40)}${previewQuestion.length > 40 ? '…' : ''}` : ''}
                </button>
              )
            })}
          </div>
        )}

        {/* Contenido — todos los ítems, uno debajo del otro, scroll continuo */}
        {(!showIndex || !isMobile) && (
          <div style={{ flex: 1, overflowY: 'auto', padding: '16px 20px' }}>
            <div style={{ maxWidth: 720, margin: '0 auto' }}>
              {loading ? (
                <p style={{ color: 'var(--text-muted)', fontStyle: 'italic' }}>Cargando…</p>
              ) : items.length === 0 ? (
                <p style={{ color: 'var(--text-muted)', fontStyle: 'italic' }}>Sin contenido.</p>
              ) : (
                <>
                  <div style={{
                    fontSize: '0.62rem', color: 'var(--text-faint)', fontStyle: 'italic',
                    marginBottom: 20, lineHeight: 1.4,
                  }}>
                    📜 Documento histórico de la tradición reformada — subordinado a la Escritura,
                    no tiene su autoridad. Se ofrece como referencia de cómo la iglesia ha
                    confesado estas doctrinas, no como la fuente misma.
                  </div>

                  {items.map(item => {
                    const key = keyOf(item)
                    const t = translations[key]
                    const isEs = t && t !== 'loading' && t !== 'error'
                    const shownQuestion = isEs ? t.question : item.question
                    const shownAnswer = isEs ? t.answer : item.answer

                    return (
                      <div
                        key={key}
                        ref={el => { if (el) itemRefs.current[key] = el }}
                        style={{ marginBottom: 28, paddingBottom: 20, borderBottom: '1px solid var(--border)' }}
                      >
                        <div style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--accent)', marginBottom: 8 }}>
                          {displayLabel(item, t)}
                        </div>

                        {shownQuestion && (
                          <p style={{ fontSize: '1rem', fontWeight: 600, color: 'var(--text-main)', marginBottom: 10 }}>
                            {shownQuestion}
                          </p>
                        )}
                        <p style={{ fontSize: '0.95rem', color: 'var(--text-main)', lineHeight: 1.6, whiteSpace: 'pre-line' }}>
                          {shownAnswer}
                        </p>

                        <div style={{ marginTop: 10 }}>
                          {isEs ? (
                            <span style={{ fontSize: '0.65rem', color: 'var(--text-faint)', fontStyle: 'italic' }}>
                              Traducido automáticamente
                            </span>
                          ) : t === 'loading' ? (
                            <span style={{ fontSize: '0.72rem', color: 'var(--text-faint)', fontStyle: 'italic' }}>Traduciendo…</span>
                          ) : (
                            <button
                              onClick={() => handleTranslate(item)}
                              style={{
                                background: 'none', border: '1px solid var(--border)', borderRadius: 5,
                                cursor: 'pointer', color: 'var(--accent)', fontSize: '0.72rem',
                                padding: '4px 10px', fontWeight: 600,
                              }}
                            >
                              {t === 'error' ? 'Reintentar traducción' : '🌐 Traducir al español'}
                            </button>
                          )}
                        </div>
                      </div>
                    )
                  })}
                </>
              )}
            </div>
          </div>
        )}
      </div>

      {showInfo && activeDoc && (
        <div
          onClick={() => setShowInfo(false)}
          style={{
            position: 'fixed', inset: 0, zIndex: 300, background: 'rgba(0,0,0,0.55)',
            display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20,
          }}
        >
          <div
            onClick={e => e.stopPropagation()}
            style={{
              maxWidth: 480, maxHeight: '80vh', overflowY: 'auto', background: 'var(--bg-panel)',
              border: '1px solid var(--border)', borderRadius: 10, padding: '18px 20px',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
              <h3 style={{ margin: 0, fontSize: '0.95rem', color: 'var(--accent)' }}>
                {docList.find(d => d.slug === activeDoc)?.name}
              </h3>
              <button aria-label="Cerrar"
                onClick={() => setShowInfo(false)}
                style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-faint)', fontSize: 16 }}
              >✕</button>
            </div>
            <p style={{ fontSize: '0.82rem', color: 'var(--text-main)', lineHeight: 1.6, whiteSpace: 'pre-line', margin: 0 }}>
              {DOC_HISTORY[activeDoc]}
            </p>
          </div>
        </div>
      )}
    </div>
  )
}

import { apiFetch } from '../../services/api'
import { useState, useEffect, memo, useMemo, useRef, useCallback } from 'react'
import { supabase } from '../../lib/supabase'
import { API_URL } from '../../config'
import { getCachedTranslation, getConfessionTranslation, getTopicIndex, getConfessionsForTopic, searchConfessionsByTopic } from '../../services/confessions'
import { sanitizeHtml } from '../../utils/sanitizeHtml'
import { IconBookmark, IconChevron, IconContext, IconInsert, IconLoader, IconSearch, IconTrash } from './shared.jsx'

// ── Traducciones locales para búsqueda ────────────────────────────────────────
const SEARCH_TRANSLATIONS = [
  { key: 'nbla',   label: 'NBLA',   file: '/bibles/nbla.json'   },
  { key: 'ntv',    label: 'NTV',    file: '/bibles/ntv.json'    },
  { key: 'rv1960', label: 'RV1960', file: '/bibles/rv1960.json' },
  { key: 'nvi',    label: 'NVI',    file: '/bibles/nvi.json'    },
  { key: 'lbla',   label: 'LBLA',   file: '/bibles/lbla.json'   },
]

// ── Web Worker para búsqueda exacta — archivo en public/bible-search.worker.js
let searchWorker = null

function getSearchWorker() {
  if (searchWorker) return searchWorker
  // El archivo vive en /public — Vite lo sirve estático sin procesarlo
  searchWorker = new Worker('/bible-search.worker.js')
  return searchWorker
}

if (typeof window !== 'undefined') {
  window.addEventListener('beforeunload', () => {
    if (searchWorker) { searchWorker.terminate(); searchWorker = null }
  })
}

export const bibleCache    = {}

const bibleInflight = {}
   // promesas en vuelo — evita fetches duplicados concurrentes
const BIBLE_CACHE_MAX = 3

export async function loadBible(file) {
  if (bibleCache[file])    return bibleCache[file]
  if (bibleInflight[file]) return bibleInflight[file]
  bibleInflight[file] = (async () => {
    try {
      const res = await fetch(file)
      if (!res.ok) throw new Error(`No se pudo cargar ${file}`)
      const data = await res.json()
      const keys = Object.keys(bibleCache)
      if (keys.length >= BIBLE_CACHE_MAX) delete bibleCache[keys[0]]
      bibleCache[file] = data
      return data
    } finally {
      delete bibleInflight[file]
    }
  })()
  return bibleInflight[file]
}

async function semanticSearch(query, apiUrl) {
  const res = await apiFetch(`${apiUrl}/api/bible-search`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ query }),
  })
  if (!res.ok) throw new Error('Error en búsqueda semántica')
  return res.json()
}

const USFM_NAMES = {
  GEN:'Génesis',EXO:'Éxodo',LEV:'Levítico',NUM:'Números',DEU:'Deuteronomio',
  JOS:'Josué',JDG:'Jueces',RUT:'Rut','1SA':'1 Samuel','2SA':'2 Samuel',
  '1KI':'1 Reyes','2KI':'2 Reyes','1CH':'1 Crónicas','2CH':'2 Crónicas',
  EZR:'Esdras',NEH:'Nehemías',EST:'Ester',JOB:'Job',PSA:'Salmos',
  PRO:'Proverbios',ECC:'Eclesiastés',SNG:'Cantares',ISA:'Isaías',
  JER:'Jeremías',LAM:'Lamentaciones',EZK:'Ezequiel',DAN:'Daniel',
  HOS:'Oseas',JOL:'Joel',AMO:'Amós',OBA:'Abdías',JON:'Jonás',
  MIC:'Miqueas',NAM:'Nahúm',HAB:'Habacuc',ZEP:'Sofonías',HAG:'Hageo',
  ZEC:'Zacarías',MAL:'Malaquías',MAT:'Mateo',MRK:'Marcos',LUK:'Lucas',
  JHN:'Juan',ACT:'Hechos',ROM:'Romanos','1CO':'1 Corintios','2CO':'2 Corintios',
  GAL:'Gálatas',EPH:'Efesios',PHP:'Filipenses',COL:'Colosenses',
  '1TH':'1 Tesalonicenses','2TH':'2 Tesalonicenses','1TI':'1 Timoteo',
  '2TI':'2 Timoteo',TIT:'Tito',PHM:'Filemón',HEB:'Hebreos',JAS:'Santiago',
  '1PE':'1 Pedro','2PE':'2 Pedro','1JN':'1 Juan','2JN':'2 Juan','3JN':'3 Juan',
  JUD:'Judas',REV:'Apocalipsis',
}

// ── Grupos de libros para filtro ─────────────────────────────────────────────
const BOOK_GROUPS = [
  { label: 'Todo',         keys: null },
  { label: 'AT',           keys: ['GEN','EXO','LEV','NUM','DEU','JOS','JDG','RUT','1SA','2SA','1KI','2KI','1CH','2CH','EZR','NEH','EST','JOB','PSA','PRO','ECC','SNG','ISA','JER','LAM','EZK','DAN','HOS','JOL','AMO','OBA','JON','MIC','NAM','HAB','ZEP','HAG','ZEC','MAL'] },
  { label: 'NT',           keys: ['MAT','MRK','LUK','JHN','ACT','ROM','1CO','2CO','GAL','EPH','PHP','COL','1TH','2TH','1TI','2TI','TIT','PHM','HEB','JAS','1PE','2PE','1JN','2JN','3JN','JUD','REV'] },
  { label: 'Evangelios',   keys: ['MAT','MRK','LUK','JHN'] },
  { label: 'Epístolas',    keys: ['ROM','1CO','2CO','GAL','EPH','PHP','COL','1TH','2TH','1TI','2TI','TIT','PHM','HEB','JAS','1PE','2PE','1JN','2JN','3JN','JUD'] },
  { label: 'Poéticos',     keys: ['JOB','PSA','PRO','ECC','SNG'] },
  { label: 'Profetas',     keys: ['ISA','JER','LAM','EZK','DAN','HOS','JOL','AMO','OBA','JON','MIC','NAM','HAB','ZEP','HAG','ZEC','MAL'] },
  { label: 'Pentateuco',   keys: ['GEN','EXO','LEV','NUM','DEU'] },
]

// Cache de búsquedas guardadas — evita roundtrips repetidos al abrir/cerrar el panel
let savedSearchesCache = null

let savedSearchesCacheUser = null

function invalidateSavedSearchesCache() { savedSearchesCache = null }

// ── SavedSearchesPanel ────────────────────────────────────────────────────────
export function SavedSearchesPanel() {
  const [searches, setSearches]         = useState(savedSearchesCache || [])
  const [loading, setLoading]           = useState(savedSearchesCache === null)
  const [expandedId, setExpandedId]     = useState(null)
  const [notes, setNotes]               = useState({})
  const [savingNote, setSavingNote]     = useState(null)
  const [loadingCtx, setLoadingCtx]     = useState({}) // { 'searchId:ref': true }
  const [localCtx, setLocalCtx]         = useState({}) // cache local de contextos pedidos en esta sesión

  async function loadSearches(force = false) {
    try {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) { setLoading(false); return }
      // Usar cache si es del mismo usuario y no se fuerza recarga
      if (!force && savedSearchesCache !== null && savedSearchesCacheUser === user.id) {
        setSearches(savedSearchesCache)
        const n = {}
        savedSearchesCache.forEach(s => { n[s.id] = s.notes || '' })
        setNotes(n)
        setLoading(false)
        return
      }
      setLoading(true)
      const { data, error } = await supabase
        .from('saved_searches')
        .select('*')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false })
      if (error) throw error
      savedSearchesCache = data || []
      savedSearchesCacheUser = user.id
      setSearches(savedSearchesCache)
      const n = {}
      ;(data || []).forEach(s => { n[s.id] = s.notes || '' })
      setNotes(n)
    } catch (err) {
      console.error('[SavedSearchesPanel] Error cargando búsquedas:', err)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadSearches()
    const handler = () => loadSearches(true)   // fuerza recarga desde Supabase al guardar nueva
    window.addEventListener('pulpito-search-saved', handler)
    return () => window.removeEventListener('pulpito-search-saved', handler)
  }, [])

  async function deleteSearch(id) {
    const { error } = await supabase
      .from('saved_searches')
      .delete()
      .eq('id', id)

    if (error) { console.error('[deleteSearch]', error); return }

    invalidateSavedSearchesCache()
    setSearches(prev => prev.filter(s => s.id !== id))
    if (expandedId === id) setExpandedId(null)
  }

  async function saveNote(id) {
    setSavingNote(id)
    const { error } = await supabase
      .from('saved_searches')
      .update({ notes: notes[id] || '' })
      .eq('id', id)
    if (error) console.error('[saveNote]', error)
    setSavingNote(null)
  }

  async function fetchContextForSaved(search, r) {
    const key = `${search.id}:${r.ref}`
    if (loadingCtx[key]) return
    setLoadingCtx(prev => ({ ...prev, [key]: true }))
    try {
      const res = await apiFetch(`${API_URL}/api/verse-contexts`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ topic: search.topic, verses: [{ ref: r.ref, text: r.text }] }),
      })
      const json = await res.json()
      const ctx = json.contexts?.[r.ref] || null
      if (!ctx) return

      // Guardar en local para esta sesión
      setLocalCtx(prev => ({ ...prev, [key]: ctx }))

      // Persistir en Supabase — merge con contextos existentes
      const updatedContexts = { ...(search.contexts || {}), [r.ref]: ctx }
      await supabase
        .from('saved_searches')
        .update({ contexts: updatedContexts })
        .eq('id', search.id)

      // Actualizar el cache local de searches
      setSearches(prev => prev.map(s =>
        s.id === search.id ? { ...s, contexts: updatedContexts } : s
      ))
      savedSearchesCache = searches.map(s =>
        s.id === search.id ? { ...s, contexts: updatedContexts } : s
      )
    } catch (err) {
      console.error('[fetchContextForSaved]', err)
    } finally {
      setLoadingCtx(prev => ({ ...prev, [key]: false }))
    }
  }

  function formatDate(iso) {
    return new Date(iso).toLocaleDateString('es-AR', { day: '2-digit', month: 'short', year: 'numeric' })
  }

  if (loading) {
    return (
      <div style={{ padding: '12px 2px', fontSize: '0.74rem', color: 'var(--text-muted)',
        display: 'flex', alignItems: 'center', gap: 6 }}>
        <IconLoader /> Cargando...
      </div>
    )
  }

  if (searches.length === 0) {
    return (
      <div style={{ padding: '10px 2px', fontSize: '0.74rem', color: 'var(--text-muted)', fontStyle: 'italic' }}>
        Todavía no guardaste ninguna búsqueda. Hacé una búsqueda por tema (IA) y guardala con el botón que aparece debajo de los resultados.
      </div>
    )
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 5, marginTop: 4 }}>
      {searches.map(s => (
        <div key={s.id} style={{
          background: 'var(--bg-main)',
          border: '1px solid var(--btn-border)',
          borderRadius: 7,
          overflow: 'hidden',
        }}>
          {/* Encabezado */}
          <div
            style={{
              display: 'flex', alignItems: 'center', justifyContent: 'space-between',
              padding: '7px 10px', cursor: 'pointer', gap: 6, userSelect: 'none',
            }}
            onClick={() => setExpandedId(expandedId === s.id ? null : s.id)}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, flex: 1, minWidth: 0 }}>
              <IconChevron open={expandedId === s.id} />
              <span
                title={s.topic}
                style={{
                  fontSize: '0.77rem', fontWeight: 700, color: 'var(--text)',
                  whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis',
                }}>
                {s.topic}
              </span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 7, flexShrink: 0 }}>
              <span style={{ fontSize: '0.63rem', color: 'var(--text-faint)' }}>
                {formatDate(s.created_at)}
              </span>
              <span style={{
                fontSize: '0.62rem', color: 'var(--text-faint)',
                background: 'var(--btn-bg)', border: '1px solid var(--btn-border)',
                borderRadius: 3, padding: '1px 5px',
              }}>
                {s.results?.length || 0} vers.
              </span>
              <button aria-label="Eliminar búsqueda"
                onClick={e => { e.stopPropagation(); deleteSearch(s.id) }}
                title="Eliminar búsqueda"
                style={{
                  background: 'none', border: 'none', cursor: 'pointer',
                  color: 'var(--text-faint)', padding: '2px',
                  display: 'flex', alignItems: 'center', borderRadius: 3,
                  transition: 'color 0.15s',
                }}
                onMouseEnter={e => e.currentTarget.style.color = '#f87171'}
                onMouseLeave={e => e.currentTarget.style.color = 'var(--text-faint)'}
              >
                <IconTrash />
              </button>
            </div>
          </div>

          {/* Contenido expandido */}
          {expandedId === s.id && (
            <div style={{ borderTop: '1px solid var(--btn-border)', padding: '8px 10px 10px' }}>

              {/* Lista de versículos con contexto */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: 7, maxHeight: 380, overflowY: 'auto' }}>
                {(s.results || []).map((r, i) => {
                  const ctxKey = `${s.id}:${r.ref}`
                  const ctx = s.contexts?.[r.ref] || localCtx[ctxKey]
                  const isLoadingThis = loadingCtx[ctxKey]
                  return (
                    <div key={i} style={{
                      background: 'var(--bg-sidebar)',
                      border: '1px solid var(--btn-border)',
                      borderRadius: 6, padding: '7px 9px',
                    }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                        <span style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--accent)' }}>
                          {r.ref}
                        </span>
                        {ctx?.genero && (
                          <span style={{
                            fontSize: '0.61rem', color: 'var(--text-faint)',
                            background: 'var(--btn-bg)', border: '1px solid var(--btn-border)',
                            borderRadius: 3, padding: '1px 5px',
                          }}>
                            {ctx.genero}
                          </span>
                        )}
                      </div>
                      <p style={{
                        fontSize: '0.77rem', color: 'var(--text)',
                        margin: '0 0 6px', lineHeight: 1.5, fontStyle: 'italic',
                      }}>
                        {r.text}
                      </p>
                      {ctx ? (
                        <div style={{
                          fontSize: '0.7rem', color: 'var(--text-muted)', lineHeight: 1.55,
                          borderTop: '1px solid var(--btn-border)', paddingTop: 6,
                          display: 'flex', flexDirection: 'column', gap: 4,
                        }}>
                          {ctx.contexto_inmediato && (
                            <p style={{ margin: 0 }}>
                              <strong style={{ color: 'var(--text)' }}>Contexto: </strong>
                              {ctx.contexto_inmediato}
                            </p>
                          )}
                          {ctx.destinatarios && (
                            <p style={{ margin: 0 }}>
                              <strong style={{ color: 'var(--text)' }}>Destinatarios: </strong>
                              {ctx.destinatarios}
                            </p>
                          )}
                          {ctx.lugar_en_libro && (
                            <p style={{ margin: 0 }}>
                              <strong style={{ color: 'var(--text)' }}>En el libro: </strong>
                              {ctx.lugar_en_libro}
                            </p>
                          )}
                        </div>
                      ) : (
                        <button
                          onClick={() => fetchContextForSaved(s, r)}
                          disabled={isLoadingThis}
                          style={{
                            display: 'flex', alignItems: 'center', gap: 4,
                            padding: '3px 8px', fontSize: '0.68rem', fontWeight: 600,
                            background: 'var(--btn-bg)', border: '1px solid var(--btn-border)',
                            borderRadius: 4, color: 'var(--text-muted)', cursor: isLoadingThis ? 'default' : 'pointer',
                            opacity: isLoadingThis ? 0.7 : 1, transition: 'all 0.15s',
                          }}
                        >
                          {isLoadingThis ? <><IconLoader /> Consultando IA...</> : <><IconContext /> Ver contexto</>}
                        </button>
                      )}
                    </div>
                  )
                })}
              </div>

              {/* Notas propias */}
              <div style={{ marginTop: 9 }}>
                <div style={{ fontSize: '0.67rem', color: 'var(--text-muted)', marginBottom: 4,
                  fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.03em',
                  display: 'flex', alignItems: 'center', gap: 5 }}>
                  Mis notas
                  {savingNote === s.id && (
                    <span style={{ fontSize: '0.61rem', color: 'var(--text-faint)', fontWeight: 400, textTransform: 'none' }}>
                      Guardando...
                    </span>
                  )}
                </div>
                <textarea
                  value={notes[s.id] || ''}
                  onChange={e => setNotes(prev => ({ ...prev, [s.id]: e.target.value }))}
                  onBlur={() => saveNote(s.id)}
                  placeholder="Tus reflexiones sobre este tema..."
                  rows={3}
                  style={{
                    width: '100%', fontSize: '0.75rem', padding: '6px 8px',
                    background: 'var(--bg-main)', border: '1px solid var(--btn-border)',
                    borderRadius: 5, color: 'var(--text)', resize: 'vertical',
                    boxSizing: 'border-box', outline: 'none', lineHeight: 1.5,
                    fontFamily: 'inherit',
                  }}
                />
                <div style={{ fontSize: '0.62rem', color: 'var(--text-faint)', marginTop: 2 }}>
                  Se guarda automáticamente al salir del campo
                </div>
              </div>
            </div>
          )}
        </div>
      ))}
    </div>
  )
}

// ── VerseCard — memoizado para evitar re-renders cuando la lista no cambia ────
const VerseCard = memo(function VerseCard({ r, editor, query, mode, onNavigateVerse, onInsert, onContext, highlightMatch }) {
  const highlighted = useMemo(() => highlightMatch(r.text, query.trim()), [r.text, query, mode])
  return (
    <div style={{
      background: 'var(--bg-main)', border: '1px solid var(--btn-border)',
      borderRadius: 6, padding: '7px 9px',
    }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
        <span
          onClick={() => onNavigateVerse && onNavigateVerse(r.usfm, r.chapter, r.verse, r.text)}
          style={{
            fontSize: '0.72rem', fontWeight: 700, color: 'var(--accent)',
            cursor: onNavigateVerse ? 'pointer' : 'default',
            textDecoration: onNavigateVerse ? 'underline' : 'none',
            textUnderlineOffset: 2,
          }}
          title={onNavigateVerse ? 'Ir a este versículo en la Biblia' : ''}
        >
          {r.ref}
        </span>
        <span style={{
          fontSize: '0.65rem', color: 'var(--text-faint)',
          background: 'var(--btn-bg)', border: '1px solid var(--btn-border)',
          borderRadius: 3, padding: '1px 5px',
        }}>
          {r.trans}
        </span>
      </div>
      <p style={{ fontSize: '0.78rem', color: 'var(--text)', margin: '0 0 6px 0', lineHeight: 1.5 }}>
        {highlighted}
      </p>
      <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
        {editor && (
          <button
            onClick={() => onInsert(r)}
            style={{
              display: 'flex', alignItems: 'center', gap: 4,
              padding: '3px 8px', fontSize: '0.7rem', fontWeight: 600,
              background: 'var(--btn-bg)', border: '1px solid var(--btn-border)',
              borderRadius: 4, color: 'var(--text-muted)', cursor: 'pointer',
              transition: 'all 0.15s',
            }}
          >
            <IconInsert /> Insertar
          </button>
        )}
        <button
          onClick={() => onContext(r)}
          title="Ver contexto histórico-literario"
          style={{
            display: 'flex', alignItems: 'center', gap: 4,
            padding: '3px 8px', fontSize: '0.7rem', fontWeight: 600,
            background: 'var(--btn-bg)', border: '1px solid var(--btn-border)',
            borderRadius: 4, color: 'var(--text-muted)', cursor: 'pointer',
            transition: 'all 0.15s',
          }}
        >
          <IconContext /> Contexto
        </button>
      </div>
    </div>
  )
})

// ── VirtualResultsList — renderiza solo los items visibles ───────────────────
// Evita montar 300-500 nodos DOM cuando hay muchos resultados exactos.
// Las alturas se MIDEN (ResizeObserver) en vez de asumir una fija: el panel es
// angosto y cada card ocupa 3-6 líneas según el texto, así que una altura fija
// hace que las cards se pisen y tapen los botones Insertar/Contexto.
const EST_ITEM_HEIGHT = 150
  // altura estimada hasta que el item se mide (incluye el gap de 5px)
const ITEM_GAP        = 5

const LIST_HEIGHT     = Math.min(Math.max(200, window.innerHeight - 260), 520)

const OVERSCAN_PX     = 400
  // px extra arriba/abajo del viewport para scroll suave

function VirtualItem({ index, top, onMeasure, children }) {
  const ref = useRef(null)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const report = () => onMeasure(index, el.offsetHeight)
    report()
    const ro = new ResizeObserver(report)
    ro.observe(el)
    return () => ro.disconnect()
  }, [index, onMeasure])
  return (
    <div ref={ref} style={{ position: 'absolute', top, left: 0, right: 0, paddingBottom: ITEM_GAP }}>
      {children}
    </div>
  )
}

const VirtualResultsList = memo(function VirtualResultsList({
  results, editor, query, mode, onNavigateVerse, onInsert, onContext, highlightMatch
}) {
  const [scrollTop, setScrollTop] = useState(0)
  const [, setTick] = useState(0)
  const containerRef = useRef(null)
  const heightsRef   = useRef(new Map())
  const resultsRef   = useRef(results)
  const rafRef       = useRef(0)

  // Resultados nuevos → alturas medidas obsoletas
  if (resultsRef.current !== results) {
    resultsRef.current = results
    heightsRef.current = new Map()
  }

  // Volver arriba cuando cambia la lista
  useEffect(() => {
    if (containerRef.current) containerRef.current.scrollTop = 0
    setScrollTop(0)
  }, [results])

  useEffect(() => () => { if (rafRef.current) cancelAnimationFrame(rafRef.current) }, [])

  const handleMeasure = useCallback((i, h) => {
    if (heightsRef.current.get(i) === h) return
    heightsRef.current.set(i, h)
    if (!rafRef.current) {
      rafRef.current = requestAnimationFrame(() => {
        rafRef.current = 0
        setTick(t => t + 1)
      })
    }
  }, [])

  // Offsets acumulados (n+1 entradas): offsets[i] = top del item i
  const n = results.length
  const heights = heightsRef.current
  const offsets = new Array(n + 1)
  offsets[0] = 0
  for (let i = 0; i < n; i++) offsets[i + 1] = offsets[i] + (heights.get(i) ?? EST_ITEM_HEIGHT)
  const totalHeight = offsets[n]

  // Búsqueda binaria: primer item cuyo borde inferior supera el borde superior visible
  const viewTop = Math.max(0, scrollTop - OVERSCAN_PX)
  const viewBottom = scrollTop + LIST_HEIGHT + OVERSCAN_PX
  let lo = 0, hi = n
  while (lo < hi) {
    const mid = (lo + hi) >> 1
    if (offsets[mid + 1] > viewTop) hi = mid; else lo = mid + 1
  }
  const startIdx = lo
  let endIdx = startIdx
  while (endIdx < n && offsets[endIdx] < viewBottom) endIdx++

  const visibleItems = []
  for (let i = startIdx; i < endIdx; i++) visibleItems.push({ item: results[i], index: i })

  return (
    <div
      ref={containerRef}
      className="search-results-scroll"
      style={{
        height: LIST_HEIGHT, overflowY: 'scroll', position: 'relative',
        scrollbarWidth: 'thin', scrollbarColor: 'var(--accent) var(--bg-panel)',
      }}
      onScroll={e => setScrollTop(e.currentTarget.scrollTop)}
    >
      {/* Spacer total para mantener el scrollbar correcto */}
      <div style={{ height: totalHeight, position: 'relative' }}>
        {visibleItems.map(({ item: r, index: i }) => (
          <VirtualItem key={i} index={i} top={offsets[i]} onMeasure={handleMeasure}>
            {r.error
              ? <div style={{ fontSize: '0.78rem', color: 'var(--danger-soft)', padding: '8px' }}>{r.error}</div>
              : <VerseCard r={r} editor={editor} query={query} mode={mode}
                  onNavigateVerse={onNavigateVerse}
                  onInsert={onInsert} onContext={onContext}
                  highlightMatch={highlightMatch} />
            }
          </VirtualItem>
        ))}
      </div>
    </div>
  )
})

// ── TranslationButton — elimina estilos inline duplicados ────────────────────
function TranslationButton({ label, active, onClick }) {
  return (
    <button
      onClick={onClick}
      style={{
        padding: '2px 8px', fontSize: '0.7rem', fontWeight: 600,
        borderRadius: 4, cursor: 'pointer',
        background: active ? 'var(--accent)' : 'var(--btn-bg)',
        border: `1px solid ${active ? 'var(--accent)' : 'var(--btn-border)'}`,
        color: active ? '#fff' : 'var(--text-muted)',
        transition: 'all 0.15s',
      }}
    >
      {label}
    </button>
  )
}

// ── BibleSearchPanel ──────────────────────────────────────────────────────────
export function BibleSearchPanel({ editor, onNavigateVerse, onOpenConfessionReader }) {
  const [query, setQuery]                   = useState('')
  const [results, setResults]               = useState([])
  const [searching, setSearching]           = useState(false)
  const [searched, setSearched]             = useState(false)
  const [fuzzyResults, setFuzzyResults]     = useState([])
  const [isFuzzy, setIsFuzzy]               = useState(false)
  const [selectedTrans, setSelectedTrans]   = useState(SEARCH_TRANSLATIONS.map(t => t.key))
  const [preferredTrans, setPreferredTrans] = useState('lbla')
  const [mode, setMode]                     = useState('exact')
  const [saving, setSaving]                 = useState(false)
  const [saveSuccess, setSaveSuccess]       = useState(false)
  const [searchError, setSearchError]       = useState('')
  const [contextModal, setContextModal]     = useState(null) // { ref, text, loading, data }
  const [modalPos, setModalPos]             = useState(null) // { x, y } — null = calcular al abrir
  const [bookFilter, setBookFilter]         = useState('Todo')
  const [sortOrder, setSortOrder]           = useState('relevance') // 'relevance' | 'canonical' | 'length'
  const [includeConfessions, setIncludeConfessions] = useState(false)
  const [confessionResults, setConfessionResults]   = useState([])
  const [confessionSearching, setConfessionSearching] = useState(false)
  const [topicList, setTopicList]                   = useState([])
  const [activeTopic, setActiveTopic]               = useState(null) // slug del tema elegido, o null
  const [showTopicBrowser, setShowTopicBrowser]     = useState(false) // menú fijo de temas, plegado por defecto — no debe competir visualmente con la búsqueda real
  const [confessionTranslations, setConfessionTranslations] = useState({}) // { "doc:id": {question,answer} | 'loading' | 'error' }
  const dragRef  = useRef({ dragging: false, startX: 0, startY: 0, origX: 0, origY: 0 })
  const inputRef = useRef(null)

  // Cerrar modal con Escape
  useEffect(() => {
    if (!contextModal) return
    function onKey(e) { if (e.key === 'Escape') setContextModal(null) }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [contextModal])

  function toggleTrans(key) {
    setSelectedTrans(prev =>
      prev.includes(key) ? prev.filter(k => k !== key) : [...prev, key]
    )
  }

  // Apenas cambian los resultados de confesiones (por tema fijo o por
  // búsqueda libre), se fija si alguno ya tiene traducción cacheada —
  // solo lectura a Supabase, no gasta nada.
  useEffect(() => {
    confessionResults.forEach(m => {
      const tKey = `${m.doc}:${m.id}`
      getCachedTranslation(m.doc, m.id).then(cached => {
        if (cached) setConfessionTranslations(t => ({ ...t, [tKey]: cached }))
      })
    })
  }, [confessionResults])

  async function translateConfessionItem(item) {
    const tKey = `${item.doc}:${item.id}`
    setConfessionTranslations(t => ({ ...t, [tKey]: 'loading' }))
    try {
      const translated = await getConfessionTranslation(item.doc, item.id, item.question, item.answer)
      setConfessionTranslations(t => ({ ...t, [tKey]: translated }))
    } catch {
      setConfessionTranslations(t => ({ ...t, [tKey]: 'error' }))
    }
  }

  useEffect(() => {
    if (!includeConfessions || topicList.length > 0) return
    getTopicIndex().then(setTopicList).catch(() => setTopicList([]))
  }, [includeConfessions, topicList.length])

  // Elegir un tema del índice fijo — no usa IA, no gasta nada, funciona
  // offline. Distinto de la búsqueda libre de arriba (esa sí llama a Groq).
  async function selectTopic(slug) {
    if (activeTopic === slug) { setActiveTopic(null); setConfessionResults([]); return }
    setActiveTopic(slug)
    setConfessionSearching(true)
    setConfessionResults([])
    try {
      const found = await getConfessionsForTopic(slug)
      setConfessionResults(found)
    } catch {
      setConfessionResults([])
    } finally {
      setConfessionSearching(false)
    }
  }

  async function handleSearch(e) {
    e.preventDefault()
    const q = query.trim()
    if (!q || q.length < 2) return
    setSearching(true)
    setResults([])
    setFuzzyResults([])
    setIsFuzzy(false)
    setSearched(false)
    setSaveSuccess(false)
    setSearchError('')
    setConfessionResults([])
    setActiveTopic(null)
    setShowTopicBrowser(false)
    if (mode === 'semantic' && includeConfessions) {
      setConfessionSearching(true)
      searchConfessionsByTopic(q)
        .then(setConfessionResults)
        .catch(() => setConfessionResults([]))
        .finally(() => setConfessionSearching(false))
    }
    try {
      if (mode === 'exact') await searchExact(q)
      else await searchSemantic(q)
    } finally {
      setSearching(false)
      setSearched(true)
    }
  }

  async function searchExact(q) {
    if (selectedTrans.length === 0) { setSearchError('Seleccioná al menos una traducción'); return }
    const toSearch = SEARCH_TRANSLATIONS.filter(t => selectedTrans.includes(t.key))
    const usfmOrder = Object.keys(USFM_NAMES)

    const bibles = []
    for (const trans of toSearch) {
      try { bibles.push({ key: trans.label, data: await loadBible(trans.file) }) }
      catch { continue }
    }
    if (bibles.length === 0) { setResults([]); return }

    const worker = getSearchWorker()
    const found = await new Promise((resolve, reject) => {
      const tid = setTimeout(() => reject(new Error('Worker timeout')), 30000)
      worker.onmessage = e => { clearTimeout(tid); resolve(e.data.found) }
      worker.onerror   = e => { clearTimeout(tid); reject(e) }
      worker.postMessage({ bibles, query: q, usfmNames: USFM_NAMES, usfmOrder })
    })

    if (found.length > 0) {
      setResults(found)
      setIsFuzzy(false)
    } else {
      // Sin resultados exactos — buscar versículos similares
      const fuzzy = await searchFuzzy(q, bibles)
      setFuzzyResults(fuzzy)
      setIsFuzzy(true)
      setResults([])
    }
  }

  async function searchFuzzy(q, bibles) {
    // Normalizar query: quitar tildes, minúsculas, dividir en palabras significativas
    const normalize = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    const stopWords = new Set(['de','la','el','en','y','a','los','las','del','por','que','un','una','con','se','su','al','es','más','mas','no','lo','si','como','para','pero','o','este','esta','esto','son','fue','ha','le','te','me','mi','tu','yo','ni','ya','sus','les'])
    const words = normalize(q).split(/\s+/).filter(w => w.length > 2 && !stopWords.has(w))
    if (words.length === 0) return []

    const usfmOrder = Object.keys(USFM_NAMES)
    const scored = []
    const MAX_RESULTS = 30

    for (const bible of bibles) {
      for (const usfm of usfmOrder) {
        const bookData = bible.data[usfm]
        if (!bookData) continue
        const bookName = USFM_NAMES[usfm] || usfm
        for (const [chap, verses] of Object.entries(bookData)) {
          for (const [verse, rawText] of Object.entries(verses)) {
            const clean = rawText.replace(/<[^>]*>/g, '')
            const norm  = normalize(clean)
            // Calcular score: cuántas palabras de la query aparecen
            let score = 0
            let matchedWords = []
            for (const w of words) {
              if (norm.includes(w)) { score++; matchedWords.push(w) }
            }
            if (score === 0) continue
            // Bonus fuerte: todas las palabras presentes
            if (score === words.length) {
              score += 3
              // Bonus extra si el versículo es corto (más preciso)
              if (clean.length < 120) score += 2
            }
            // Bonus: palabras aparecen en orden consecutivo
            if (words.length > 1 && norm.includes(words.join(' '))) score += 4
            // Penalización leve por versículos muy largos
            if (clean.length > 300) score -= 1
            scored.push({
              score, matchedWords,
              trans: bible.key,
              usfm, bookName,
              chapter: chap,
              verse,
              text: clean,
              ref: `${bookName} ${chap}:${verse}`,
              grupo: 'Similar',
            })
          }
        }
      }
    }

    // Ordenar por score desc, limitar y deduplicar por ref
    scored.sort((a, b) => b.score - a.score)
    const seen = new Set()
    const top = []
    for (const r of scored) {
      if (seen.has(r.ref)) continue
      seen.add(r.ref)
      top.push(r)
      if (top.length >= MAX_RESULTS) break
    }
    return top
  }

  async function searchSemantic(q) {
    let refs
    try {
      const data = await semanticSearch(q, API_URL)
      refs = data.refs
    } catch {
      setResults([])
      return
    }
    if (!refs || refs.length === 0) { setResults([]); return }

    const transObj = SEARCH_TRANSLATIONS.find(t => t.key === preferredTrans) || SEARCH_TRANSLATIONS[0]
    let bible
    try { bible = await loadBible(transObj.file) } catch { setResults([]); return }

    const found = []
    for (const ref of refs) {
      const text = bible?.[ref.usfm]?.[String(ref.chapter)]?.[String(ref.verse)]
      if (!text) continue
      const bookName = USFM_NAMES[ref.usfm] || ref.usfm
      found.push({
        trans: transObj.label,
        usfm: ref.usfm, bookName,
        chapter: String(ref.chapter),
        verse: String(ref.verse),
        text,
        ref: `${bookName} ${ref.chapter}:${ref.verse}`,
        grupo: ref.grupo || 'General',
        order: refs.indexOf(ref),
      })
    }
    setResults(found)
  }

  function insertVerse(result) {
    if (!editor) return
    const clean = result.text.replace(/<[^>]*>/g, '')
    editor.chain().focus().insertContent(
      `<blockquote><strong>${result.ref} (${result.trans})</strong><br/>${clean}</blockquote>`
    ).run()
  }

  function highlightMatch(text, q) {
    if (!q || mode === 'semantic') return text
    const norm = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
    const normText = norm(text)
    const normQ    = norm(q)
    const words    = normQ.split(/\s+/).filter(Boolean)

    // Exact phrase first
    const phraseIdx = normText.indexOf(normQ)
    if (phraseIdx !== -1) {
      return (
        <>
          {text.slice(0, phraseIdx)}
          <mark style={{ background: 'var(--accent)', color: '#fff', borderRadius: 2, padding: '0 2px', fontWeight: 700 }}>
            {text.slice(phraseIdx, phraseIdx + q.length)}
          </mark>
          {text.slice(phraseIdx + q.length)}
        </>
      )
    }

    // Multi-word: highlight each matched word individually
    if (words.length <= 1) return text
    const stopWords = new Set(['de','la','el','en','y','a','los','las','del','por','que','un','una','con','se','su','al','es'])
    const searchWords = words.filter(w => w.length > 2 && !stopWords.has(w))
    if (searchWords.length === 0) return text

    // Build segments
    const segments = []
    let i = 0
    while (i < text.length) {
      let matched = false
      for (const w of searchWords) {
        const slice = norm(text.slice(i, i + w.length + 2))
        const wIdx  = slice.indexOf(w)
        if (wIdx === 0) {
          segments.push(
            <mark key={i} style={{ background: '#c9a22733', color: 'var(--accent)', borderRadius: 2, padding: '0 1px', fontWeight: 600, textDecoration: 'underline', textDecorationColor: 'var(--accent)', textUnderlineOffset: 2 }}>
              {text.slice(i, i + w.length)}
            </mark>
          )
          i += w.length
          matched = true
          break
        }
      }
      if (!matched) {
        const last = segments[segments.length - 1]
        if (typeof last === 'string') segments[segments.length - 1] = last + text[i]
        else segments.push(text[i])
        i++
      }
    }
    return <>{segments}</>
  }

  async function fetchContext(r) {
    setModalPos(null) // reset posición al abrir
    setContextModal({ ref: r.ref, text: r.text, loading: true, data: null })
    try {
      const res = await apiFetch(`${API_URL}/api/verse-contexts`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ topic: query.trim() || r.ref, verses: [{ ref: r.ref, text: r.text }] }),
      })
      const json = await res.json()
      const data = json.contexts?.[r.ref] || null
      setContextModal(prev => ({ ...prev, loading: false, data }))
    } catch {
      setContextModal(prev => ({ ...prev, loading: false, data: null }))
    }
  }

  function getInitialModalPos() {
    const modalWidth = 360
    const toolsWidth = 310
    const x = Math.max(8, window.innerWidth - toolsWidth - modalWidth - 12)
    const y = 80
    return { x, y }
  }

  function onDragStart(e) {
    e.preventDefault()
    const pos = modalPos ?? getInitialModalPos()
    if (!modalPos) setModalPos(pos)
    dragRef.current = { dragging: true, startX: e.clientX, startY: e.clientY, origX: pos.x, origY: pos.y }

    function onMove(e) {
      if (!dragRef.current.dragging) return
      setModalPos({
        x: Math.max(0, dragRef.current.origX + e.clientX - dragRef.current.startX),
        y: Math.max(0, dragRef.current.origY + e.clientY - dragRef.current.startY),
      })
    }
    function onUp() {
      dragRef.current.dragging = false
      window.removeEventListener('mousemove', onMove)
      window.removeEventListener('mouseup', onUp)
    }
    window.addEventListener('mousemove', onMove)
    window.addEventListener('mouseup', onUp)
  }

  function insertContext() {
    if (!editor || !contextModal?.data) return
    const ctx = contextModal.data
    const lines = [
      `📖 Contexto de ${contextModal.ref}`,
      ctx.genero ? `Género: ${ctx.genero}` : '',
      ctx.contexto_inmediato ? `Contexto: ${ctx.contexto_inmediato}` : '',
      ctx.destinatarios ? `Destinatarios: ${ctx.destinatarios}` : '',
      ctx.lugar_en_libro ? `En el libro: ${ctx.lugar_en_libro}` : '',
    ].filter(Boolean).join('<br/>')
    editor.chain().focus().insertContent(`<blockquote>${lines}</blockquote>`).run()
    setContextModal(null)
  }

  async function generateAndSave() {
    setSaving(true)
    try {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) { setSearchError('Tenés que estar con sesión iniciada para guardar búsquedas.'); setSaving(false); return }
      const toSave = isFuzzy ? fuzzyResults : results
      const { error } = await supabase
        .from('saved_searches')
        .insert({
          user_id:  user.id,
          topic:    query.trim(),
          results:  toSave,
          contexts: {},
          notes:    '',
        })
      if (error) throw error
      window.dispatchEvent(new CustomEvent('pulpito-search-saved'))
      setSaveSuccess(true)
      setTimeout(() => setSaveSuccess(false), 3000)
    } catch (err) {
      console.error('[generateAndSave]', err)
      setSearchError('Error al guardar la búsqueda. Intentá de nuevo.')
    } finally {
      setSaving(false)
    }
  }

  // ── Filtro por libro + ordenamiento ────────────────────────────────────────
  const CANONICAL_ORDER = ['GEN','EXO','LEV','NUM','DEU','JOS','JDG','RUT','1SA','2SA','1KI','2KI','1CH','2CH','EZR','NEH','EST','JOB','PSA','PRO','ECC','SNG','ISA','JER','LAM','EZK','DAN','HOS','JOL','AMO','OBA','JON','MIC','NAM','HAB','ZEP','HAG','ZEC','MAL','MAT','MRK','LUK','JHN','ACT','ROM','1CO','2CO','GAL','EPH','PHP','COL','1TH','2TH','1TI','2TI','TIT','PHM','HEB','JAS','1PE','2PE','1JN','2JN','3JN','JUD','REV']
  const filterGroup = BOOK_GROUPS.find(g => g.label === bookFilter)
  const filterKeys  = filterGroup?.keys || null

  function applyFilterSort(arr) {
    let out = filterKeys ? arr.filter(r => filterKeys.includes(r.usfm)) : arr
    if (sortOrder === 'canonical') {
      out = [...out].sort((a, b) => {
        const ai = CANONICAL_ORDER.indexOf(a.usfm)
        const bi = CANONICAL_ORDER.indexOf(b.usfm)
        if (ai !== bi) return ai - bi
        if (Number(a.chapter) !== Number(b.chapter)) return Number(a.chapter) - Number(b.chapter)
        return Number(a.verse) - Number(b.verse)
      })
    } else if (sortOrder === 'length') {
      out = [...out].sort((a, b) => b.text.length - a.text.length)
    }
    return out
  }

  const filteredResults      = applyFilterSort(results)
  const filteredFuzzyResults = applyFilterSort(fuzzyResults)
  const activeResults        = isFuzzy ? filteredFuzzyResults : filteredResults
  const totalFiltered        = activeResults.length
  const totalUnfiltered      = (isFuzzy ? fuzzyResults : results).length

  return (
    <div style={{ marginTop: 4 }}>

      {/* Toggle modo */}
      <div style={{ display: 'flex', gap: 4, marginBottom: 8 }}>
        {[
          { key: 'exact',    label: 'Palabra exacta' },
          { key: 'semantic', label: 'Por tema (IA)'  },
        ].map(m => (
          <button
            key={m.key}
            onClick={() => { setMode(m.key); setResults([]); setSearched(false); setSaveSuccess(false) }}
            style={{
              flex: 1, padding: '4px 0', fontSize: '0.72rem', fontWeight: 600,
              borderRadius: 5, cursor: 'pointer',
              background: mode === m.key ? 'var(--accent)' : 'var(--btn-bg)',
              border: `1px solid ${mode === m.key ? 'var(--accent)' : 'var(--btn-border)'}`,
              color: mode === m.key ? '#fff' : 'var(--text-muted)',
              transition: 'all 0.15s',
            }}
          >
            {m.label}
          </button>
        ))}
      </div>

      {/* Lectura completa de documentos confesionales — visible en cualquier
          modo de búsqueda, no solo en semántico: leer el documento entero
          no depende de qué estés buscando en la Biblia. */}
      {onOpenConfessionReader && (
        <button
          type="button"
          onClick={onOpenConfessionReader}
          style={{
            display: 'flex', alignItems: 'center', gap: 8, width: '100%',
            padding: '8px 10px', marginBottom: 8, borderRadius: 6,
            background: 'var(--btn-bg)', border: '1px solid var(--btn-border)',
            color: 'var(--text-main)', cursor: 'pointer', textAlign: 'left',
            fontSize: '0.74rem', fontWeight: 600, transition: 'all 0.15s',
          }}
        >
          <span style={{ fontSize: '0.95rem', flexShrink: 0 }}>📖</span>
          <span>Leer confesiones/catecismos completos</span>
        </button>
      )}

      {/* Selector de traducciones */}
      {mode === 'exact' ? (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, marginBottom: 7 }}>
          {SEARCH_TRANSLATIONS.map(t => (
            <TranslationButton key={t.key} label={t.label}
              active={selectedTrans.includes(t.key)}
              onClick={() => toggleTrans(t.key)} />
          ))}
        </div>
      ) : (
        <div style={{ marginBottom: 7 }}>
          <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)', marginBottom: 4 }}>Mostrar en:</div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
            {SEARCH_TRANSLATIONS.map(t => (
              <TranslationButton key={t.key} label={t.label}
                active={preferredTrans === t.key}
                onClick={() => setPreferredTrans(t.key)} />
            ))}
          </div>
        </div>
      )}

      {/* Hint modo semántico */}
      {mode === 'semantic' && (
        <>
          <p style={{ fontSize: '0.7rem', color: 'var(--text-muted)', margin: '0 0 5px 0', fontStyle: 'italic' }}>
            La IA sugiere versículos relacionados aunque no contengan la palabra exacta.
          </p>
          <label style={{
            display: 'flex', alignItems: 'center', gap: 6, marginBottom: 4,
            fontSize: '0.7rem', color: 'var(--text-muted)', cursor: 'pointer',
          }}>
            <input
              type="checkbox"
              checked={includeConfessions}
              onChange={e => {
                setIncludeConfessions(e.target.checked)
                if (!e.target.checked) setShowTopicBrowser(false)
              }}
              style={{ cursor: 'pointer' }}
            />
            Incluir confesiones/catecismos relacionados con tu búsqueda
          </label>
          {includeConfessions && (
            <button
              type="button"
              onClick={() => setShowTopicBrowser(s => !s)}
              style={{
                background: 'none', border: 'none', cursor: 'pointer', padding: 0,
                fontSize: '0.64rem', color: 'var(--text-faint)', textDecoration: 'underline',
                marginBottom: 7, display: 'block',
              }}
            >
              {showTopicBrowser ? '▲ ' : '▼ '}
              o explorar manualmente por tema (sin relación con tu búsqueda)
            </button>
          )}
          {includeConfessions && showTopicBrowser && topicList.length > 0 && (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, marginBottom: 7 }}>
              {topicList.map(t => (
                <button
                  key={t.slug}
                  onClick={() => selectTopic(t.slug)}
                  title="No usa IA — es un índice fijo, funciona sin conexión"
                  style={{
                    padding: '2px 8px', borderRadius: 10, fontSize: '0.64rem', cursor: 'pointer',
                    background: activeTopic === t.slug ? 'var(--accent)' : 'var(--btn-bg)',
                    border: `1px solid ${activeTopic === t.slug ? 'var(--accent)' : 'var(--btn-border)'}`,
                    color: activeTopic === t.slug ? '#fff' : 'var(--text-muted)',
                  }}
                >
                  {t.label}
                </button>
              ))}
            </div>
          )}
        </>
      )}

      {/* Input */}
      <form onSubmit={handleSearch} style={{ display: 'flex', gap: 5 }}>
        <input
          ref={inputRef}
          value={query}
          onChange={e => { setQuery(e.target.value); setSearched(false) }}
          placeholder={mode === 'exact' ? '"gracia", "fe sin obras"...' : '"amor incondicional", "sufrimiento"...'}
          style={{
            flex: 1, padding: '6px 9px', fontSize: '0.8rem',
            background: 'var(--bg-main)', border: '1px solid var(--btn-border)',
            borderRadius: 6, color: 'var(--text)', outline: 'none',
          }}
        />
        <button
          type="submit"
          disabled={searching || query.trim().length < 2}
          style={{
            padding: '6px 10px', borderRadius: 6, cursor: 'pointer',
            background: 'var(--accent)', border: 'none', color: '#fff',
            display: 'flex', alignItems: 'center', gap: 4, fontSize: '0.8rem',
            opacity: searching || query.trim().length < 2 ? 0.6 : 1,
            transition: 'opacity 0.15s',
          }}
        >
          {searching ? <IconLoader /> : <IconSearch />}
          {searching ? '' : 'Ir'}
        </button>
      </form>

      {/* Error inline — reemplaza alert() */}
      {searchError && (
        <div style={{
          marginTop: 6, padding: '5px 9px', fontSize: '0.72rem',
          color: 'var(--danger-soft)', background: 'rgba(248,113,113,0.08)',
          border: '1px solid rgba(248,113,113,0.25)', borderRadius: 5,
        }}>
          {searchError}
        </div>
      )}

      {/* Filtro libro + orden — sólo si hay resultados */}
      {searched && (isFuzzy ? fuzzyResults.length : results.length) > 0 && (
        <div style={{ marginTop: 8, display: 'flex', flexDirection: 'column', gap: 5 }}>
          {/* Filtro testamento/grupo */}
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 3, alignItems: 'center' }}>
            <span style={{ fontSize: '0.65rem', color: 'var(--text-faint)', marginRight: 2 }}>📖</span>
            {BOOK_GROUPS.map(g => (
              <button key={g.label} onClick={() => setBookFilter(g.label)} style={{
                padding: '2px 7px', fontSize: '0.65rem', fontWeight: 600, borderRadius: 4, cursor: 'pointer',
                background: bookFilter === g.label ? 'var(--accent)' : 'var(--btn-bg)',
                border: `1px solid ${bookFilter === g.label ? 'var(--accent)' : 'var(--btn-border)'}`,
                color: bookFilter === g.label ? '#fff' : 'var(--text-muted)',
                transition: 'all 0.12s',
              }}>{g.label}</button>
            ))}
          </div>
          {/* Ordenamiento */}
          <div style={{ display: 'flex', gap: 3, alignItems: 'center' }}>
            <span style={{ fontSize: '0.65rem', color: 'var(--text-faint)', marginRight: 2 }}>↕</span>
            {[
              { key: 'relevance', label: 'Relevancia' },
              { key: 'canonical', label: 'Bíblico'   },
              { key: 'length',    label: 'Longitud'   },
            ].map(s => (
              <button key={s.key} onClick={() => setSortOrder(s.key)} style={{
                padding: '2px 7px', fontSize: '0.65rem', fontWeight: 600, borderRadius: 4, cursor: 'pointer',
                background: sortOrder === s.key ? '#2a3d52' : 'var(--btn-bg)',
                border: `1px solid ${sortOrder === s.key ? '#4a6a8a' : 'var(--btn-border)'}`,
                color: sortOrder === s.key ? '#a8c8e8' : 'var(--text-muted)',
                transition: 'all 0.12s',
              }}>{s.label}</button>
            ))}
          </div>
        </div>
      )}

      {/* Resultados */}
      {searched && (
        <div style={{ marginTop: 8 }}>
          <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', marginBottom: 6, fontWeight: 600 }}>
            {isFuzzy && filteredFuzzyResults.length > 0
              ? <span style={{ color: '#f97316' }}>✦ No se encontró exacto — {totalFiltered}{totalFiltered < totalUnfiltered ? ` de ${totalUnfiltered}` : ''} versículos similares</span>
              : totalFiltered === 0
              ? <span>{totalUnfiltered > 0 ? `Sin resultados en "${bookFilter}" — quitá el filtro para ver los ${totalUnfiltered}` : 'Sin resultados'}</span>
              : `${totalFiltered}${totalFiltered < totalUnfiltered ? ` de ${totalUnfiltered}` : ''} resultado${totalFiltered !== 1 ? 's' : ''}${mode === 'semantic' ? ' — sugeridos por IA' : ''}`
            }
          </div>
          {/* Resultados fuzzy */}
          {isFuzzy && fuzzyResults.length > 0 && (
            <div className="search-results-scroll" style={{
              display: 'flex', flexDirection: 'column', gap: 6,
              maxHeight: 'calc(100vh - 260px)', minHeight: 0,
              overflowY: 'auto',
              paddingBottom: 8, paddingRight: 4,
              scrollbarWidth: 'thin',
              scrollbarColor: 'var(--accent) var(--bg-panel)',
            }}>
              {filteredFuzzyResults.map((r, i) => (
                <div key={i} style={{
                  background: 'var(--bg-panel)', border: '1px solid var(--border)',
                  borderRadius: 7, padding: '8px 10px', fontSize: '0.78rem',
                  borderLeft: '3px solid #f97316',
                }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                    <span style={{ fontWeight: 700, color: 'var(--accent)', fontSize: '0.72rem' }}>{r.ref}</span>
                    <span style={{ fontSize: '0.65rem', color: '#f97316', background: 'rgba(249,115,22,0.1)', padding: '1px 6px', borderRadius: 10 }}>
                      {r.matchedWords.join(', ')}
                    </span>
                  </div>
                  <div style={{ color: 'var(--text)', lineHeight: 1.5 }}
                    dangerouslySetInnerHTML={{ __html: sanitizeHtml(r.text) }} />
                  <div style={{ display: 'flex', gap: 6, marginTop: 6 }}>
                    <button onClick={() => insertVerse(r)} style={{
                      fontSize: '0.68rem', padding: '2px 8px', borderRadius: 4,
                      background: 'var(--accent)', color: '#fff', border: 'none', cursor: 'pointer'
                    }}>+ Insertar</button>
                    <button onClick={() => fetchContext(r)} style={{
                      fontSize: '0.68rem', padding: '2px 8px', borderRadius: 4,
                      background: 'transparent', color: 'var(--text-muted)',
                      border: '1px solid var(--border)', cursor: 'pointer'
                    }}>Contexto</button>
                  </div>
                </div>
              ))}
            </div>
          )}
          {/* Lista de resultados — agrupada en modo semántico, virtualizada en modo exacto */}
          {mode === 'semantic' && filteredResults.length > 0 ? (() => {
            const grupoMap = new Map()
            for (const r of filteredResults) {
              const g = r.grupo || 'General'
              if (!grupoMap.has(g)) grupoMap.set(g, [])
              grupoMap.get(g).push(r)
            }
            const grupos = Array.from(grupoMap.entries()).map(([nombre, items]) => ({ nombre, items }))
            return (
              <div className="search-results-scroll" style={{
                display: 'flex', flexDirection: 'column', gap: 10,
                maxHeight: 'calc(100vh - 260px)', minHeight: 0,
                overflowY: 'auto', paddingRight: 4,
                scrollbarWidth: 'thin',
                scrollbarColor: 'var(--accent) var(--bg-panel)',
              }}>
                {grupos.map(grupo => (
                  <div key={grupo.nombre}>
                    <div style={{
                      fontSize: '0.63rem', fontWeight: 700, color: 'var(--accent)',
                      textTransform: 'uppercase', letterSpacing: '0.06em',
                      padding: '3px 0 5px', borderBottom: '1px solid var(--border)', marginBottom: 5,
                    }}>
                      {grupo.nombre}
                      <span style={{ color: 'var(--text-faint)', fontWeight: 400, marginLeft: 5 }}>
                        ({grupo.items.length})
                      </span>
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                      {grupo.items.map((r, i) => (
                        <VerseCard key={i} r={r} editor={editor} query={query} mode={mode}
                          onNavigateVerse={onNavigateVerse}
                          onInsert={insertVerse} onContext={fetchContext}
                          highlightMatch={highlightMatch} />
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )
          })() : (
            !isFuzzy && <VirtualResultsList
              results={filteredResults}
              editor={editor}
              query={query}
              mode={mode}
              onNavigateVerse={onNavigateVerse}
              onInsert={insertVerse}
              onContext={fetchContext}
              highlightMatch={highlightMatch}
            />
          )}

          {/* Botón guardar — aparece cuando hay resultados en cualquier modo */}
          {(results.length > 0 || fuzzyResults.length > 0) && (
            <button
              onClick={generateAndSave}
              disabled={saving || saveSuccess}
              style={{
                marginTop: 8, width: '100%', padding: '7px 10px',
                fontSize: '0.75rem', fontWeight: 600, borderRadius: 6,
                cursor: saving || saveSuccess ? 'default' : 'pointer',
                background: saveSuccess ? 'var(--accent)' : 'var(--btn-bg)',
                border: `1px solid ${saveSuccess ? 'var(--accent)' : 'var(--btn-border)'}`,
                color: saveSuccess ? '#fff' : 'var(--text-muted)',
                display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 5,
                transition: 'all 0.2s',
                opacity: saving ? 0.75 : 1,
              }}
            >
              {saving
                ? <><IconLoader /> Guardando...</>
                : saveSuccess
                  ? '✓ Búsqueda guardada'
                  : <><IconBookmark /> Guardar esta búsqueda</>
              }
            </button>
          )}
        </div>
      )}

      {/* ── Confesiones/catecismos — SIEMPRE separado visualmente de los
          versículos, nunca mezclado en la misma lista. Estos documentos
          son resúmenes históricos y humanos de doctrina, no Escritura.
          Independiente de "searched": puede activarse solo con tocar un
          tema del índice fijo, sin haber hecho ninguna búsqueda bíblica. ── */}
      {mode === 'semantic' && includeConfessions && (confessionSearching || confessionResults.length > 0) && (
        <div style={{
          marginTop: 12, paddingTop: 10, borderTop: '1px dashed var(--border)',
        }}>
          <div style={{
            fontSize: '0.62rem', color: 'var(--text-faint)', fontStyle: 'italic',
            marginBottom: 6, lineHeight: 1.4,
          }}>
            📜 Documentos históricos de la tradición reformada — subordinados a la Escritura,
            no tienen su autoridad. Se ofrecen como referencia de cómo la iglesia ha
            confesado estas doctrinas, no como la fuente misma.
          </div>
          {!confessionSearching && confessionResults.length > 0 && (
            <div style={{ fontSize: '0.66rem', fontWeight: 600, color: 'var(--text-muted)', marginBottom: 6 }}>
              {activeTopic
                ? `Sobre el tema: ${topicList.find(t => t.slug === activeTopic)?.label || activeTopic}`
                : `Según tu búsqueda: "${query.trim()}"`}
            </div>
          )}
          {confessionSearching ? (
            <p style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontStyle: 'italic', margin: 0 }}>
              Buscando en confesiones…
            </p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {confessionResults.map(m => {
                const tKey = `${m.doc}:${m.id}`
                const t = confessionTranslations[tKey]
                const isEs = t && t !== 'loading' && t !== 'error'
                const shown = isEs ? t : m
                return (
                  <div key={tKey} style={{ borderLeft: '2px solid var(--line-strong)', paddingLeft: 8 }}>
                    <div style={{ fontSize: '0.66rem', fontWeight: 700, color: 'var(--text-muted)', marginBottom: 2 }}>
                      {m.docName} — {m.label}
                    </div>
                    {shown.question && (
                      <p style={{ fontSize: '0.71rem', color: 'var(--text)', margin: '0 0 2px', fontWeight: 600 }}>
                        {shown.question}
                      </p>
                    )}
                    <p style={{ fontSize: '0.71rem', color: 'var(--text-muted)', margin: 0, lineHeight: 1.4 }}>
                      {shown.answer}
                    </p>
                    <div style={{ marginTop: 4 }}>
                      {isEs ? (
                        <span style={{ fontSize: '0.6rem', color: 'var(--text-faint)', fontStyle: 'italic' }}>
                          Traducido automáticamente
                        </span>
                      ) : t === 'loading' ? (
                        <span style={{ fontSize: '0.64rem', color: 'var(--text-faint)', fontStyle: 'italic' }}>Traduciendo…</span>
                      ) : (
                        <button
                          onClick={() => translateConfessionItem(m)}
                          style={{
                            background: 'none', border: '1px solid var(--border)', borderRadius: 5,
                            cursor: 'pointer', color: 'var(--accent)', fontSize: '0.62rem',
                            padding: '2px 7px', fontWeight: 600,
                          }}
                        >
                          {t === 'error' ? 'Reintentar traducción' : '🌐 Traducir al español'}
                        </button>
                      )}
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>
      )}

      {/* ── Modal de contexto — draggable + resizable ── */}
      {contextModal && (() => {
        const pos = modalPos ?? getInitialModalPos()
        return (
          <div
            style={{
              position: 'fixed',
              left: pos.x,
              top: pos.y,
              zIndex: 1050,
              width: 360,
              minWidth: 240,
              minHeight: 180,
              maxHeight: '75vh',
              background: 'var(--bg-panel)',
              border: '1px solid var(--border)',
              borderRadius: 10,
              boxShadow: '0 12px 40px rgba(0,0,0,0.55)',
              resize: 'both',
              overflow: 'auto',
              display: 'flex',
              flexDirection: 'column',
            }}
          >
            {/* Header — agarrá acá para mover */}
            <div
              onMouseDown={onDragStart}
              style={{
                display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                padding: '10px 12px 8px',
                borderBottom: '1px solid var(--border)',
                cursor: 'grab',
                userSelect: 'none',
                flexShrink: 0,
                background: 'var(--bg-panel)',
                borderRadius: '10px 10px 0 0',
              }}
            >
              <div>
                <div style={{ fontSize: '0.65rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 2 }}>
                  Contexto histórico-literario
                </div>
                <div style={{ fontSize: '0.85rem', fontWeight: 700, color: 'var(--accent)' }}>
                  {contextModal.ref}
                </div>
              </div>
              <button aria-label="Cerrar (Esc)"
                onMouseDown={e => e.stopPropagation()}
                onClick={() => setContextModal(null)}
                title="Cerrar (Esc)"
                style={{
                  background: 'none', border: 'none', cursor: 'pointer',
                  color: 'var(--text-muted)', fontSize: '1rem', lineHeight: 1,
                  padding: '2px 5px', borderRadius: 4,
                  transition: 'color 0.15s, background 0.15s',
                }}
                onMouseEnter={e => { e.currentTarget.style.background = 'var(--bg-hover)'; e.currentTarget.style.color = 'var(--text)' }}
                onMouseLeave={e => { e.currentTarget.style.background = 'none'; e.currentTarget.style.color = 'var(--text-muted)' }}
              >✕</button>
            </div>

            {/* Cuerpo */}
            <div style={{ padding: '12px 14px 14px', overflowY: 'auto', flex: 1 }}>

              {/* Versículo */}
              <p style={{
                fontSize: '0.78rem', color: 'var(--text)', fontStyle: 'italic',
                lineHeight: 1.55, margin: '0 0 12px',
                paddingBottom: 10, borderBottom: '1px solid var(--border)',
              }}>
                {contextModal.text}
              </p>

              {/* Contenido */}
              {contextModal.loading ? (
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'var(--text-muted)', fontSize: '0.8rem', padding: '6px 0' }}>
                  <IconLoader /> Consultando contexto...
                </div>
              ) : contextModal.data ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 11 }}>
                  {contextModal.data.genero && (
                    <span style={{
                      alignSelf: 'flex-start', fontSize: '0.65rem', fontWeight: 700,
                      color: 'var(--accent)', background: 'var(--btn-bg)',
                      border: '1px solid var(--border)',
                      borderRadius: 4, padding: '2px 8px',
                      textTransform: 'uppercase', letterSpacing: '0.05em',
                    }}>
                      {contextModal.data.genero}
                    </span>
                  )}
                  {[
                    { label: 'Contexto inmediato', value: contextModal.data.contexto_inmediato },
                    { label: 'Destinatarios',      value: contextModal.data.destinatarios      },
                    { label: 'En el libro',        value: contextModal.data.lugar_en_libro     },
                  ].filter(f => f.value).map(f => (
                    <div key={f.label}>
                      <div style={{
                        fontSize: '0.63rem', fontWeight: 700, color: 'var(--text-muted)',
                        textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 4,
                      }}>
                        {f.label}
                      </div>
                      <div style={{ fontSize: '0.78rem', color: 'var(--text)', lineHeight: 1.55 }}>
                        {f.value}
                      </div>
                    </div>
                  ))}

                  {editor && (
                    <button
                      onClick={insertContext}
                      style={{
                        marginTop: 2, padding: '7px 12px', fontSize: '0.75rem', fontWeight: 600,
                        borderRadius: 6, cursor: 'pointer',
                        background: 'var(--accent)', border: 'none', color: '#fff',
                        display: 'flex', alignItems: 'center', gap: 5,
                        alignSelf: 'flex-start', transition: 'background 0.15s',
                      }}
                      onMouseEnter={e => e.currentTarget.style.background = 'var(--accent-hover)'}
                      onMouseLeave={e => e.currentTarget.style.background = 'var(--accent)'}
                    >
                      <IconInsert /> Insertar en el sermón
                    </button>
                  )}
                </div>
              ) : (
                <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', fontStyle: 'italic' }}>
                  No se pudo obtener el contexto. Intentá de nuevo.
                </div>
              )}
            </div>

            {/* Hint resize */}
            <div style={{
              fontSize: '0.6rem', color: 'var(--text-faint)', textAlign: 'right',
              padding: '0 6px 4px', flexShrink: 0, userSelect: 'none',
            }}>
              ↔ arrastrar · ↘ redimensionar
            </div>
          </div>
        )
      })()}
    </div>
  )
}

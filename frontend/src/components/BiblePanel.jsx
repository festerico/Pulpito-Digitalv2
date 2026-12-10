import { apiFetch } from '../services/api'
import { useEffect, useLayoutEffect, useState, useRef } from 'react'
import { API_URL } from '../config'
import { BOOKS } from '../data/books'
import { supabase } from '../lib/supabase'
import { findLibraryMatches } from '../services/library'
import { fragmentoAlrededor } from '../utils/libraryText'
import { posicionMenu } from '../utils/menuPosition'
import LibraryPageModal from './LibraryPageModal'
import {
  findChapterConfessionVerses, findConfessionMatches,
  getCachedTranslation, getConfessionTranslation,
} from '../services/confessions'
import {
  findChapterDictionaryVerses, findDictionaryMatches,
  getCachedDictionaryTranslation, getDictionaryTranslation,
} from '../services/bibleDictionary'

const TRANSLATIONS = [
  { key: 'nbla', label: 'NBLA', local: true, file: '/bibles/nbla.json' },
  { key: 'ntv',  label: 'NTV',  local: true, file: '/bibles/ntv.json'  },
  { key: 'rv1960', label: 'RV1960', local: true,  file: '/bibles/rv1960.json'    },
  { key: 'nvi',    label: 'NVI',    local: true,  file: '/bibles/nvi.json'       },
  { key: 'lbla',   label: 'LBLA',   local: true,  file: '/bibles/lbla.json'      },
]

const CHAPTER_COUNT = {
  'Génesis': 50, 'Éxodo': 40, 'Levítico': 27, 'Números': 36, 'Deuteronomio': 34,
  'Josué': 24, 'Jueces': 21, 'Rut': 4, '1 Samuel': 31, '2 Samuel': 24,
  '1 Reyes': 22, '2 Reyes': 25, '1 Crónicas': 29, '2 Crónicas': 36,
  'Esdras': 10, 'Nehemías': 13, 'Ester': 10, 'Job': 42, 'Salmos': 150,
  'Proverbios': 31, 'Eclesiastés': 12, 'Cantares': 8, 'Isaías': 66,
  'Jeremías': 52, 'Lamentaciones': 5, 'Ezequiel': 48, 'Daniel': 12,
  'Oseas': 14, 'Joel': 3, 'Amós': 9, 'Abdías': 1, 'Jonás': 4,
  'Miqueas': 7, 'Nahúm': 3, 'Habacuc': 3, 'Sofonías': 3, 'Hageo': 2,
  'Zacarías': 14, 'Malaquías': 4, 'Mateo': 28, 'Marcos': 16, 'Lucas': 24,
  'Juan': 21, 'Hechos': 28, 'Romanos': 16, '1 Corintios': 16,
  '2 Corintios': 13, 'Gálatas': 6, 'Efesios': 6, 'Filipenses': 4,
  'Colosenses': 4, '1 Tesalonicenses': 5, '2 Tesalonicenses': 3,
  '1 Timoteo': 6, '2 Timoteo': 4, 'Tito': 3, 'Filemón': 1,
  'Hebreos': 13, 'Santiago': 5, '1 Pedro': 5, '2 Pedro': 3,
  '1 Juan': 5, '2 Juan': 1, '3 Juan': 1, 'Judas': 1, 'Apocalipsis': 22
}

const localCache = {}

// ── Formato inteligente de referencias ────────────────────────────────────────
// [1,2,3,4,9]   → "Marcos 2:1-4, 9"
// [1,3,5]       → "Marcos 2:1, 3, 5"
// [1,2,5,6,9]   → "Marcos 2:1-2, 5-6, 9"
function buildRefLabel(bookName, chapter, verseNumbers) {
  const sorted = [...verseNumbers].sort((a, b) => a - b)
  const groups = []
  let start = sorted[0]
  let end   = sorted[0]

  for (let i = 1; i < sorted.length; i++) {
    if (sorted[i] === end + 1) {
      end = sorted[i]
    } else {
      groups.push(start === end ? `${start}` : `${start}-${end}`)
      start = sorted[i]
      end   = sorted[i]
    }
  }
  groups.push(start === end ? `${start}` : `${start}-${end}`)

  return `${bookName} ${chapter}:${groups.join(', ')}`
}

// ── Clasificación AT / NT ─────────────────────────────────────────────────────
const AT_USFM = new Set(['GEN','EXO','LEV','NUM','DEU','JOS','JDG','RUT','1SA','2SA',
  '1KI','2KI','1CH','2CH','EZR','NEH','EST','JOB','PSA','PRO','ECC','SNG',
  'ISA','JER','LAM','EZK','DAN','HOS','JOL','AMO','OBA','JON','MIC','NAM',
  'HAB','ZEP','HAG','ZEC','MAL'])

const USFM_TO_NAME = {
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

// ── NotesListModal ────────────────────────────────────────────────────────────
function NotesListModal({ onClose, onOpenNote, translationFile }) {
  const [allNotes, setAllNotes]   = useState([])
  const [loading, setLoading]     = useState(true)
  const [search, setSearch]       = useState('')
  const [filter, setFilter]       = useState('recent')
  const [exportStep, setExportStep] = useState(null) // null | 'confirm' | 'exporting'

  useEffect(() => {
    async function load() {
      try {
        const { data: { user } } = await supabase.auth.getUser()
        if (!user) return
        const { data } = await supabase
          .from('verse_notes')
          .select('*')
          .eq('user_id', user.id)
          .order('created_at', { ascending: false })
        setAllNotes(data || [])
      } catch (err) {
        console.error('[NotesListModal]', err)
      } finally {
        setLoading(false)
      }
    }
    load()
    function onKey(e) { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  function formatRef(n) {
    const book = USFM_TO_NAME[n.book_usfm] || n.book_usfm
    const vs = n.verse_start === n.verse_end
      ? `${n.chapter}:${n.verse_start}`
      : `${n.chapter}:${n.verse_start}-${n.verse_end}`
    return `${book} ${vs}`
  }

  function formatDate(iso) {
    return new Date(iso).toLocaleDateString('es-AR', { day: '2-digit', month: 'short', year: 'numeric' })
  }

  const filtered = allNotes
    .filter(n => {
      if (filter === 'at') return AT_USFM.has(n.book_usfm)
      if (filter === 'nt') return !AT_USFM.has(n.book_usfm)
      return true
    })
    .filter(n => {
      if (!search.trim()) return true
      const bookName = (USFM_TO_NAME[n.book_usfm] || n.book_usfm).toLowerCase()
      return bookName.includes(search.trim().toLowerCase())
    })
    .sort((a, b) => {
      if (filter === 'oldest') return new Date(a.created_at) - new Date(b.created_at)
      return new Date(b.created_at) - new Date(a.created_at)
    })

  const FILTERS = [
    { key: 'recent',  label: 'Más recientes' },
    { key: 'oldest',  label: 'Más antiguas'  },
    { key: 'at',      label: 'A.T.'          },
    { key: 'nt',      label: 'N.T.'          },
  ]

  return (
    <div
      onClick={onClose}
      style={{
        position: 'fixed', inset: 0, zIndex: 1050,
        background: 'rgba(0,0,0,0.4)',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        padding: 16,
      }}
    >
      <div
        onClick={e => e.stopPropagation()}
        style={{
          background: 'var(--bg-panel)',
          border: '1px solid var(--border)',
          borderRadius: 10,
          width: '100%', maxWidth: 480,
          maxHeight: '80vh',
          display: 'flex', flexDirection: 'column',
          boxShadow: '0 12px 40px rgba(0,0,0,0.5)',
        }}
      >
        {/* Header */}
        <div style={{
          display: 'flex', justifyContent: 'space-between', alignItems: 'center',
          padding: '12px 14px 10px', borderBottom: '1px solid var(--border)', flexShrink: 0,
        }}>
          <div style={{ fontSize: '0.85rem', fontWeight: 700, color: 'var(--text)' }}>
            Mis notas
            {!loading && (
              <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)', fontWeight: 400, marginLeft: 6 }}>
                {allNotes.length} en total
              </span>
            )}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            {filtered.length > 0 && !exportStep && (
              <button
                onClick={() => setExportStep('confirm')}
                style={{
                  fontSize: '0.7rem', fontWeight: 600, padding: '4px 10px',
                  borderRadius: 5, cursor: 'pointer', border: '1px solid var(--border)',
                  background: 'var(--btn-bg)', color: 'var(--text-muted)',
                }}
              >
                Exportar Word
              </button>
            )}
            <button aria-label="Cerrar" onClick={onClose} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)', fontSize: '1rem', padding: '2px 5px' }}>✕</button>
          </div>
        </div>

        {/* Búsqueda + filtros */}
        <div style={{ padding: '10px 14px 8px', borderBottom: '1px solid var(--border)', flexShrink: 0 }}>
          <input
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Buscar por libro..."
            style={{
              width: '100%', fontSize: '0.8rem', padding: '6px 10px',
              background: 'var(--bg-main)', border: '1px solid var(--border)',
              borderRadius: 6, color: 'var(--text)', outline: 'none',
              boxSizing: 'border-box', marginBottom: 8,
            }}
          />
          <div style={{ display: 'flex', gap: 5 }}>
            {FILTERS.map(f => (
              <button
                key={f.key}
                onClick={() => setFilter(f.key)}
                style={{
                  flex: 1, padding: '4px 0', fontSize: '0.7rem', fontWeight: 600,
                  borderRadius: 5, cursor: 'pointer',
                  background: filter === f.key ? 'var(--accent)' : 'var(--btn-bg)',
                  border: `1px solid ${filter === f.key ? 'var(--accent)' : 'var(--border)'}`,
                  color: filter === f.key ? '#fff' : 'var(--text-muted)',
                  transition: 'all 0.15s',
                }}
              >{f.label}</button>
            ))}
          </div>
        </div>

        {/* Diálogo exportar */}
        {exportStep === 'confirm' && (
          <div style={{
            margin: '0 14px 0', padding: '12px 14px',
            background: 'var(--bg-main)', border: '1px solid var(--border)',
            borderRadius: 8, flexShrink: 0,
          }}>
            <p style={{ fontSize: '0.8rem', color: 'var(--text)', margin: '0 0 10px', lineHeight: 1.5 }}>
              ¿Incluir el texto de cada versículo en el documento?
            </p>
            <div style={{ display: 'flex', gap: 6 }}>
              <button
                onClick={async () => {
                  setExportStep('exporting')
                  await (await import('../utils/exportWord')).exportNotesToWord(filtered, translationFile, true)
                  setExportStep(null)
                }}
                style={{
                  flex: 1, padding: '6px 0', fontSize: '0.75rem', fontWeight: 600,
                  borderRadius: 6, cursor: 'pointer', border: 'none',
                  background: 'var(--accent)', color: '#fff',
                }}
              >
                Sí, incluir versículos
              </button>
              <button
                onClick={async () => {
                  setExportStep('exporting')
                  await (await import('../utils/exportWord')).exportNotesToWord(filtered, translationFile, false)
                  setExportStep(null)
                }}
                style={{
                  flex: 1, padding: '6px 0', fontSize: '0.75rem', fontWeight: 600,
                  borderRadius: 6, cursor: 'pointer',
                  border: '1px solid var(--border)', background: 'none', color: 'var(--text-muted)',
                }}
              >
                No, solo notas
              </button>
              <button
                onClick={() => setExportStep(null)}
                style={{
                  padding: '6px 10px', fontSize: '0.75rem', fontWeight: 600,
                  borderRadius: 6, cursor: 'pointer',
                  border: '1px solid var(--border)', background: 'none', color: 'var(--text-faint)',
                }}
              >
                Cancelar
              </button>
            </div>
          </div>
        )}
        {exportStep === 'exporting' && (
          <div style={{ padding: '8px 14px', fontSize: '0.75rem', color: 'var(--text-muted)', flexShrink: 0 }}>
            Generando documento...
          </div>
        )}

        {/* Lista */}
        <div style={{ overflowY: 'auto', flex: 1, padding: '8px 14px 12px' }}>
          {loading ? (
            <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', padding: '16px 0', textAlign: 'center' }}>
              Cargando notas...
            </div>
          ) : filtered.length === 0 ? (
            <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', fontStyle: 'italic', padding: '16px 0', textAlign: 'center' }}>
              {allNotes.length === 0 ? 'Todavía no tenés notas guardadas.' : 'Sin resultados para ese filtro.'}
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              {filtered.map(n => (
                <div
                  key={n.id}
                  onClick={() => onOpenNote(n)}
                  style={{
                    background: 'var(--bg-main)', border: '1px solid var(--border)',
                    borderRadius: 7, padding: '8px 10px', cursor: 'pointer',
                    transition: 'border-color 0.15s',
                  }}
                  onMouseEnter={e => e.currentTarget.style.borderColor = 'var(--accent)'}
                  onMouseLeave={e => e.currentTarget.style.borderColor = 'var(--border)'}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                    <span style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--accent)' }}>
                      {formatRef(n)}
                    </span>
                    <span style={{ fontSize: '0.62rem', color: 'var(--text-faint)', flexShrink: 0, marginLeft: 8 }}>
                      {formatDate(n.created_at)}
                    </span>
                  </div>
                  <p style={{
                    fontSize: '0.76rem', color: 'var(--text-muted)', margin: 0,
                    lineHeight: 1.45, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis',
                  }}>
                    {n.text}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

// ── NoteModal ─────────────────────────────────────────────────────────────────
function NoteModal({ modal, onSave, onDelete, onClose }) {
  const [text, setText]       = useState(modal.note?.text || '')
  const [saving, setSaving]   = useState(false)
  const [saved, setSaved]     = useState(false)
  const isNew = !modal.note?.id

  useEffect(() => {
    function onKey(e) { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  async function handleSave() {
    if (!text.trim()) return
    setSaving(true)
    await onSave(text.trim())
    setSaving(false)
    setSaved(true)
    setTimeout(() => setSaved(false), 2000)
  }

  async function handleBlur() {
    if (!text.trim() || text === (modal.note?.text || '')) return
    setSaving(true)
    await onSave(text.trim())
    setSaving(false)
    setSaved(true)
    setTimeout(() => setSaved(false), 2000)
  }

  return (
    <div
      onClick={onClose}
      style={{
        position: 'fixed', inset: 0, zIndex: 1050,
        background: 'rgba(0,0,0,0.35)',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        padding: 16,
      }}
    >
      <div
        onClick={e => e.stopPropagation()}
        style={{
          background: 'var(--bg-panel)',
          border: '1px solid var(--border)',
          borderRadius: 10,
          width: '100%', maxWidth: 400,
          boxShadow: '0 12px 40px rgba(0,0,0,0.5)',
          display: 'flex', flexDirection: 'column',
        }}
      >
        {/* Header */}
        <div style={{
          display: 'flex', justifyContent: 'space-between', alignItems: 'center',
          padding: '10px 14px 8px', borderBottom: '1px solid var(--border)',
        }}>
          <div>
            <div style={{ fontSize: '0.63rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 2 }}>
              {isNew ? 'Nueva nota' : 'Nota'}
            </div>
            <div style={{ fontSize: '0.85rem', fontWeight: 700, color: 'var(--accent)' }}>
              {modal.ref}
            </div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            {saving && <span style={{ fontSize: '0.65rem', color: 'var(--text-faint)' }}>Guardando...</span>}
            {saved  && <span style={{ fontSize: '0.65rem', color: 'var(--accent)' }}>✓ Guardado</span>}
            <button aria-label="Cerrar"
              onClick={onClose}
              style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)', fontSize: '1rem', padding: '2px 5px' }}
            >✕</button>
          </div>
        </div>

        {/* Textarea siempre editable */}
        <div style={{ padding: '12px 14px' }}>
          <textarea
            autoFocus
            value={text}
            onChange={e => setText(e.target.value)}
            onBlur={handleBlur}
            placeholder="Escribí tu nota sobre este versículo..."
            rows={5}
            style={{
              width: '100%', fontSize: '0.82rem', padding: '8px 10px',
              background: 'var(--bg-main)', border: '1px solid var(--border)',
              borderRadius: 6, color: 'var(--text)', resize: 'vertical',
              boxSizing: 'border-box', outline: 'none', lineHeight: 1.55,
              fontFamily: 'inherit',
            }}
          />
          <div style={{ fontSize: '0.62rem', color: 'var(--text-faint)', marginTop: 3 }}>
            Se guarda automáticamente al salir del campo
          </div>
        </div>

        {/* Acciones */}
        <div style={{ display: 'flex', justifyContent: 'space-between', padding: '0 14px 12px', gap: 6 }}>
          {modal.note?.id ? (
            <button
              onClick={() => onDelete(modal.note.id)}
              style={{
                padding: '6px 12px', fontSize: '0.75rem', fontWeight: 600,
                borderRadius: 6, cursor: 'pointer', border: '1px solid var(--border)',
                background: 'none', color: 'var(--danger-soft)',
              }}
            >
              Eliminar
            </button>
          ) : <div />}
          <button
            onClick={handleSave}
            disabled={!text.trim() || saving}
            style={{
              padding: '6px 14px', fontSize: '0.75rem', fontWeight: 600,
              borderRadius: 6, cursor: 'pointer', border: 'none',
              background: 'var(--accent)', color: '#fff',
              opacity: !text.trim() || saving ? 0.6 : 1,
            }}
          >
            {saving ? 'Guardando...' : 'Guardar'}
          </button>
        </div>
      </div>
    </div>
  )
}

// ── Helpers de resaltado ─────────────────────────────────────────────────────
const HL_BG     = ['', 'rgba(234,179,8,0.18)', 'rgba(234,179,8,0.42)', 'rgba(234,179,8,0.72)']
const HL_BORDER = ['3px solid transparent', 'rgba(234,179,8,0.35)', 'rgba(234,179,8,0.65)', 'rgba(234,179,8,1)']

// Contenedor del menú contextual: mide su tamaño real y se reubica para que se vea completo.
// Si el menú es más alto que la pantalla, tiene scroll propio.
function ContextMenuBox({ x, y, minWidth, children }) {
  const ref = useRef(null)
  const [pos, setPos] = useState({ left: x, top: y })
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const next = posicionMenu({
      x, y, ancho: el.offsetWidth, alto: el.offsetHeight,
      anchoVentana: window.innerWidth, altoVentana: window.innerHeight,
    })
    setPos(p => (p.left === next.left && p.top === next.top ? p : next))
  })   // sin dependencias: si el contenido cambia de alto con el menú abierto, se vuelve a medir
  return (
    <div ref={ref} onClick={e => e.stopPropagation()} style={{
      position: 'fixed', left: pos.left, top: pos.top, zIndex: 2000,
      background: 'var(--bg-panel)', border: '1px solid var(--border)',
      borderRadius: 10, minWidth,
      boxShadow: '0 8px 30px rgba(0,0,0,0.45), 0 2px 8px rgba(0,0,0,0.3)',
      maxHeight: window.innerHeight - 16, overflowY: 'auto', overflowX: 'hidden',
    }}>
      {children}
    </div>
  )
}

export default function BiblePanel({
  book,
  chapter,
  onChapterChange,
  onBookChange,
  translation,
  onTranslationChange,
  onSelectVerse,
  onSelectMultiple,
  selectedVerse,
  editor,
  onRunExegesis,
  onOpenComparison,
}) {
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [fontSize, setFontSize] = useState(15)
  const [selectedVerses, setSelectedVerses] = useState([])

  // ── Resaltado ─────────────────────────────────────────────────────────────
  const [highlights, setHighlights]     = useState({}) // { [verse]: level 1-3 }
  const [highlightMode, setHighlightMode] = useState(false)

  // ── Notas ─────────────────────────────────────────────────────────────────
  const [notes, setNotes]         = useState([]) // array de notas del capítulo actual
  const [noteModal, setNoteModal] = useState(null)
  const [notesListOpen, setNotesListOpen] = useState(false) // { mode:'edit'|'view', note, verseStart, verseEnd, ref }

  // ── Historial de navegación ──────────────────────────────────────────────
  const [navHistory, setNavHistory]   = useState([])  // [{book, chapter}]
  const [navFuture,  setNavFuture]    = useState([])  // para redo

  // ── Marcadores ────────────────────────────────────────────────────────────
  const [bookmarks, setBookmarks]     = useState([])  // [{book_usfm, bookName, chapter, verse, label}]
  const [showBookmarks, setShowBookmarks] = useState(false)

  // ── Context menu ─────────────────────────────────────────────────────────
  const [ctxMenu, setCtxMenu] = useState(null) // { x, y, verse }

  // ── Versículos del capítulo actual ───────────────────────────────────────
  const [verses, setVerses] = useState([])
  const scrollContainerRef  = useRef(null)

  // ── Referencias cruzadas ──────────────────────────────────────────────────
  const [crossRefs,     setCrossRefs]     = useState([])   // [{ref, text, usfm, chapter, verse}]
  const [showCrossRefs, setShowCrossRefs] = useState(false)
  const [crossLoading,  setCrossLoading]  = useState(false)

  // ── Confesiones/catecismos reformados ──────────────────────────────────────
  const [confessionVerses,      setConfessionVerses]      = useState(new Set()) // qué versículos del capítulo tienen coincidencia
  const [showConfession,        setShowConfession]        = useState(false)
  const [confessionLoading,     setConfessionLoading]     = useState(false)
  const [confessionMatches,     setConfessionMatches]     = useState([]) // coincidencias del versículo elegido
  const [confessionTranslations, setConfessionTranslations] = useState({}) // { [number]: {question,answer} | 'loading' | 'error' }

  const [dictionaryVerses,      setDictionaryVerses]      = useState(new Set()) // qué versículos del capítulo tienen término(s) de diccionario
  const [showDictionary,        setShowDictionary]        = useState(false)
  const [dictionaryLoading,     setDictionaryLoading]     = useState(false)
  const [dictionaryMatches,     setDictionaryMatches]     = useState([]) // términos del versículo elegido
  const [dictionaryTranslations, setDictionaryTranslations] = useState({}) // { [slug]: {term,definition} | 'loading' | 'error' }

  const [showLibrary,    setShowLibrary]    = useState(false)
  const [libraryLoading, setLibraryLoading] = useState(false)
  const [libraryError,   setLibraryError]   = useState(false)
  const [libraryResult,  setLibraryResult]  = useState({ alcance: 'versiculo', items: [], ref: null })
  const [libraryPage,    setLibraryPage]    = useState(null) // página abierta en ventana flotante

  // ── Strong ────────────────────────────────────────────────────────────────
  const [strongVerses, setStrongVerses]     = useState(null)
  const [strongLexicon, setStrongLexicon]   = useState(null)
  const [strongEntries, setStrongEntries]   = useState([])
  const [expandedStrong, setExpandedStrong] = useState(null)
  const [showStrong, setShowStrong]           = useState(false)

  useEffect(() => {
    fetch('/strong_verses.json').then(r => r.json()).then(setStrongVerses).catch(() => {})
    fetch('/strong_lexicon.json').then(r => r.json()).then(setStrongLexicon).catch(() => {})
  }, [])

  // Cargar marcadores de Supabase al montar
  useEffect(() => {
    async function loadBookmarks() {
      try {
        const { data: { user } } = await supabase.auth.getUser()
        if (!user) return
        const { data } = await supabase
          .from('verse_bookmarks')
          .select('*')
          .eq('user_id', user.id)
          .order('created_at', { ascending: false })
        setBookmarks(data || [])
      } catch {}
    }
    loadBookmarks()
  }, [])

  // Cargar la biblia local en cache cuando cambia la traducción
  useEffect(() => {
    const transDef = TRANSLATIONS.find(t => t.key === translation) ?? TRANSLATIONS[0]
    if (!transDef.local || localCache[transDef.key]) return
    fetch(transDef.file)
      .then(r => r.json())
      .then(data => { localCache[transDef.key] = data })
      .catch(err => console.error('[localCache load]', err))
  }, [translation])

  // Cargar versículos cuando cambia libro, capítulo o traducción
  useEffect(() => {
    let cancelled = false
    let retryTimer = null

    setLoading(true)
    setError('')
    setSelectedVerses([])
    setStrongEntries([])
    setExpandedStrong(null)

    async function loadChapter() {
      const transDef = TRANSLATIONS.find(t => t.key === translation) ?? TRANSLATIONS[0]

      if (!localCache[transDef.key]) {
        if (!cancelled) retryTimer = setTimeout(loadChapter, 150)
        return
      }

      const data = localCache[transDef.key]
      const chapData = data?.[book.usfm]?.[String(chapter)] || {}
      const loaded = Object.entries(chapData)
        .map(([v, text]) => ({ verse: parseInt(v), text }))
        .sort((a, b) => a.verse - b.verse)

      // Cargar highlights y notas del capítulo
      try {
        const { data: { user } } = await supabase.auth.getUser()
        if (user) {
          const [{ data: hData }, { data: nData }] = await Promise.all([
            supabase.from('verse_highlights')
              .select('verse, level')
              .eq('user_id', user.id).eq('book_usfm', book.usfm).eq('chapter', chapter),
            supabase.from('verse_notes')
              .select('*')
              .eq('user_id', user.id).eq('book_usfm', book.usfm).eq('chapter', chapter),
          ])
          if (!cancelled) {
            const map = {}
            ;(hData || []).forEach(h => { map[h.verse] = h.level })
            setHighlights(map)
            setNotes(nData || [])
          }
        } else {
          if (!cancelled) { setHighlights({}); setNotes([]) }
        }
      } catch (err) { console.error('[loadHighlightsAndNotes]', err) }

      if (!cancelled) { setVerses(loaded); setLoading(false) }
    }

    loadChapter()
    return () => { cancelled = true; if (retryTimer) clearTimeout(retryTimer) }
  }, [book, chapter, translation])

  // Qué versículos de este capítulo tienen coincidencia en alguna confesión —
  // independiente de la traducción de la Biblia (el índice es por libro/
  // capítulo/versículo, no por texto). Si falla (ej. offline y el índice
  // todavía no está cacheado), simplemente no se muestra ningún ícono —
  // nunca bloquea ni rompe la carga del capítulo.
  useEffect(() => {
    let cancelled = false
    findChapterConfessionVerses(book.usfm, chapter)
      .then(set => { if (!cancelled) setConfessionVerses(set) })
      .catch(() => { if (!cancelled) setConfessionVerses(new Set()) })
    return () => { cancelled = true }
  }, [book, chapter])

  // Qué versículos de este capítulo tienen término(s) de diccionario bíblico
  // asociados (Easton/Smith) — mismo criterio que confessionVerses: si el
  // índice no está disponible ahora (offline), no se muestra ícono, nunca
  // rompe la carga del capítulo.
  useEffect(() => {
    let cancelled = false
    findChapterDictionaryVerses(book.usfm, chapter)
      .then(set => { if (!cancelled) setDictionaryVerses(set) })
      .catch(() => { if (!cancelled) setDictionaryVerses(new Set()) })
    return () => { cancelled = true }
  }, [book, chapter])

  const totalChapters = CHAPTER_COUNT[book.name] ?? 1

  // Scroll al inicio del capítulo en cada cambio de navegación
  const selectedVerseRef = useRef(null)
  useEffect(() => {
    if (scrollContainerRef.current) {
      scrollContainerRef.current.scrollTop = 0
    }
  }, [book, chapter])

  // Scroll automático al versículo seleccionado
  useEffect(() => {
    if (selectedVerse && selectedVerseRef.current) {
      selectedVerseRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' })
    }
  }, [selectedVerse?.verse, chapter])

  // Auto-seleccionar versículo target después de cargar capítulo
  useEffect(() => {
    if (!targetVerse || loading || verses.length === 0) return
    const v = verses.find(v => v.verse === targetVerse)
    if (v) {
      setSelectedVerses([v])
      onSelectVerse(v)
      if (onSelectMultiple) onSelectMultiple([v])
      // Esperar al DOM para hacer scroll
      setTimeout(() => {
        if (selectedVerseRef.current) {
          selectedVerseRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' })
        }
      }, 120)
    }
    setTargetVerse(null)
  }, [verses, loading])

  function toggleVerse(v) {
    setSelectedVerses(prev => {
      const exists = prev.find(s => s.verse === v.verse)
      if (exists) {
        // Destoggle — si queda solo uno, también lo quitamos
        const next = prev.filter(s => s.verse !== v.verse)
        // Si queda uno solo, lo ponemos como selectedVerse normal
        if (next.length === 1) onSelectVerse(next[0])
        else if (next.length === 0) onSelectVerse(null)
        return next
      } else {
        const next = [...prev, v].sort((a, b) => a.verse - b.verse)
        // Notificar al padre con el primero como referencia
        onSelectVerse(next[0])
        if (onSelectMultiple) onSelectMultiple(next)
        return next
      }
    })
  }

  function handleVerseClick(v) {
    // En modo resaltador, ciclar el nivel de resaltado
    if (highlightMode) {
      toggleHighlight(v)
      return
    }

    // Cargar Strong del versículo
    setExpandedStrong(null)
    if (strongVerses && strongLexicon) {
      const ids = strongVerses?.[book.usfm]?.[String(chapter)]?.[String(v.verse)] || []
      const entries = ids
        .map(id => ({ id, ...(strongLexicon[id] || {}) }))
        .filter(e => e.g || e.w)
      setStrongEntries(entries)
    }

    if (selectedVerses.length > 0) {
      toggleVerse(v)
    } else {
      setSelectedVerses([v])
      onSelectVerse(v)
      if (onSelectMultiple) onSelectMultiple([v])
    }
  }

  function clearSelection() {
    setSelectedVerses([])
    onSelectVerse(null)
    if (onSelectMultiple) onSelectMultiple([])
  }

  async function toggleHighlight(v) {
    const current = highlights[v.verse] || 0
    const next = current >= 3 ? 0 : current + 1

    // Optimistic update — UI responde al instante
    setHighlights(prev => {
      const n = { ...prev }
      if (next === 0) delete n[v.verse]
      else n[v.verse] = next
      return n
    })

    // Sync en segundo plano
    try {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return
      if (next === 0) {
        await supabase.from('verse_highlights').delete()
          .eq('user_id', user.id).eq('book_usfm', book.usfm)
          .eq('chapter', chapter).eq('verse', v.verse)
      } else {
        await supabase.from('verse_highlights').upsert({
          user_id: user.id, book_usfm: book.usfm,
          chapter, verse: v.verse, level: next,
        }, { onConflict: 'user_id,book_usfm,chapter,verse' })
      }
    } catch (err) {
      console.error('[toggleHighlight]', err)
    }
  }

  // ── Funciones de notas ───────────────────────────────────────────────────
  function openNoteEditor() {
    const verses = selectedVerses.length > 0 ? selectedVerses : selectedVerse ? [selectedVerse] : []
    if (verses.length === 0) return
    const verseStart = Math.min(...verses.map(v => parseInt(v.verse)))
    const verseEnd   = Math.max(...verses.map(v => parseInt(v.verse)))
    const ref = verseStart === verseEnd
      ? `${book.name} ${chapter}:${verseStart}`
      : `${book.name} ${chapter}:${verseStart}-${verseEnd}`
    const existing = notes.find(n => n.verse_start === verseStart && n.verse_end === verseEnd)
    setNoteModal({ mode: 'edit', note: existing || null, verseStart, verseEnd, ref })
  }

  function openNoteViewer(note) {
    const ref = note.verse_start === note.verse_end
      ? `${book.name} ${chapter}:${note.verse_start}`
      : `${book.name} ${chapter}:${note.verse_start}-${note.verse_end}`
    setNoteModal({ mode: 'view', note, verseStart: note.verse_start, verseEnd: note.verse_end, ref })
  }

  async function saveNote(text) {
    try {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return
      const { verseStart, verseEnd, note } = noteModal
      if (note?.id) {
        const { data, error } = await supabase.from('verse_notes')
          .update({ text, updated_at: new Date().toISOString() })
          .eq('id', note.id).select().single()
        if (error) throw error
        setNotes(prev => prev.map(n => n.id === note.id ? data : n))
      } else {
        const { data, error } = await supabase.from('verse_notes')
          .insert({ user_id: user.id, book_usfm: book.usfm, chapter, verse_start: verseStart, verse_end: verseEnd, text })
          .select().single()
        if (error) throw error
        setNotes(prev => [...prev, data])
      }
      setNoteModal(null)
    } catch (err) {
      console.error('[saveNote]', err)
    }
  }

  async function deleteNote(id) {
    try {
      await supabase.from('verse_notes').delete().eq('id', id)
      setNotes(prev => prev.filter(n => n.id !== id))
      setNoteModal(null)
    } catch (err) {
      console.error('[deleteNote]', err)
    }
  }

  function getVerseNote(verseNum) {
    return notes.find(n => n.verse_start === verseNum) || null
  }

  function insertMultiple() {
    if (!editor || selectedVerses.length === 0) return
    const sorted = [...selectedVerses].sort((a, b) => a.verse - b.verse)
    const refLabel = buildRefLabel(book.name, chapter, sorted.map(v => v.verse))

    const text = sorted
      .map(v => `<strong>${v.verse}</strong> ${v.text.replace(/<[^>]*>/g, '')}`)
      .join(' ')

    editor.chain().focus().insertContent(
      `<blockquote>${text}<br/><strong>${refLabel}</strong></blockquote>`
    ).run()

    clearSelection()
  }

  function runExegesisMultiple() {
    if (selectedVerses.length === 0) return
    const sorted = [...selectedVerses].sort((a, b) => a.verse - b.verse)
    const refLabel = buildRefLabel(book.name, chapter, sorted.map(v => v.verse))
    const combinedText = sorted.map(v => `[${v.verse}] ${v.text}`).join(' ')
    if (onRunExegesis) onRunExegesis(refLabel, combinedText)
    clearSelection()
  }

  const isVerseSelected = (v) => selectedVerses.some(s => s.verse === v.verse)

  const [showChapterModal, setShowChapterModal] = useState(false)
  const [quickNav, setQuickNav]                 = useState('')
  const [quickNavErr, setQuickNavErr]           = useState(false)
  const [targetVerse, setTargetVerse]           = useState(null)

  // ── Historial de navegación ──────────────────────────────────────────────
  function navigateTo(newBook, newChapter) {
    setNavHistory(prev => [...prev.slice(-19), { book, chapter }])
    setNavFuture([])
    if (newBook && newBook.name !== book.name) onBookChange(newBook)
    onChapterChange(newChapter)
  }

  function navBack() {
    if (navHistory.length === 0) return
    const prev = navHistory[navHistory.length - 1]
    setNavFuture(f => [{ book, chapter }, ...f])
    setNavHistory(h => h.slice(0, -1))
    if (prev.book.name !== book.name && onBookChange) onBookChange(prev.book)
    onChapterChange(prev.chapter)
  }

  function navForward() {
    if (navFuture.length === 0) return
    const next = navFuture[0]
    setNavHistory(h => [...h, { book, chapter }])
    setNavFuture(f => f.slice(1))
    if (next.book.name !== book.name && onBookChange) onBookChange(next.book)
    onChapterChange(next.chapter)
  }

  // ── Marcadores ────────────────────────────────────────────────────────────
  async function toggleBookmark(v) {
    try {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return
      const existing = bookmarks.find(b =>
        b.book_usfm === book.usfm && b.chapter === chapter && b.verse === v.verse
      )
      if (existing) {
        await supabase.from('verse_bookmarks').delete().eq('id', existing.id)
        setBookmarks(bk => bk.filter(b => b.id !== existing.id))
      } else {
        const { data, error } = await supabase.from('verse_bookmarks').insert({
          user_id: user.id, book_usfm: book.usfm, book_name: book.name,
          chapter, verse: v.verse,
          label: `${book.name} ${chapter}:${v.verse}`,
        }).select().single()
        if (!error && data) setBookmarks(bk => [data, ...bk])
      }
    } catch (err) { console.error('[toggleBookmark]', err) }
  }

  function isBookmarked(verse) {
    return bookmarks.some(b => b.book_usfm === book.usfm && b.chapter === chapter && b.verse === verse)
  }

  // ── Referencias cruzadas ──────────────────────────────────────────────────
  async function fetchCrossRefs(v) {
    if (showCrossRefs && crossRefs.length > 0) { setShowCrossRefs(false); return }
    setCrossLoading(true)
    setShowCrossRefs(true)
    setCrossRefs([])
    try {
      const verseText = v.text.replace(/<[^>]*>/g, '')
      const ref = `${book.name} ${chapter}:${v.verse}`
      const res = await apiFetch(`${API_URL}/api/search/semantic`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: verseText, reference: ref, limit: 5 }),
      })
      if (!res.ok) throw new Error()
      const data = await res.json()
      // Load texts from localCache
      const transDef = TRANSLATIONS.find(t => t.key === translation) ?? TRANSLATIONS[0]
      const bible = localCache[transDef.key]
      const found = (data.refs || [])
        .filter(r => !(r.usfm === book.usfm && String(r.chapter) === String(chapter) && String(r.verse) === String(v.verse)))
        .slice(0, 5)
        .map(r => {
          const text = bible?.[r.usfm]?.[String(r.chapter)]?.[String(r.verse)] || ''
          const bookName = USFM_TO_NAME[r.usfm] || r.usfm
          return { ref: `${bookName} ${r.chapter}:${r.verse}`, text: text.replace(/<[^>]*>/g,''), usfm: r.usfm, chapter: r.chapter, verse: r.verse }
        })
        .filter(r => r.text)
      setCrossRefs(found)
    } catch { setCrossRefs([]) }
    finally { setCrossLoading(false) }
  }

  // ── Confesiones/catecismos reformados ──────────────────────────────────────
  async function fetchConfessionMatches(v) {
    if (showConfession && confessionMatches.length > 0) { setShowConfession(false); return }
    setConfessionLoading(true)
    setShowConfession(true)
    setConfessionMatches([])
    setConfessionTranslations({})
    try {
      const matches = await findConfessionMatches(book.usfm, chapter, v.verse)
      setConfessionMatches(matches)
      // Precargar traducciones que ya existan en caché — no gasta nada,
      // es solo una lectura a Supabase. Las que no estén cacheadas se
      // traducen recién si el usuario toca "Traducir".
      matches.forEach(m => {
        const tKey = `${m.doc}:${m.id}`
        getCachedTranslation(m.doc, m.id).then(cached => {
          if (cached) setConfessionTranslations(t => ({ ...t, [tKey]: cached }))
        })
      })
    } catch { setConfessionMatches([]) }
    finally { setConfessionLoading(false) }
  }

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

  // ── Diccionario bíblico (Easton's / Smith's) ────────────────────────────
  async function fetchDictionaryMatches(v) {
    if (showDictionary && dictionaryMatches.length > 0) { setShowDictionary(false); return }
    setDictionaryLoading(true)
    setShowDictionary(true)
    setDictionaryMatches([])
    setDictionaryTranslations({})
    try {
      const matches = await findDictionaryMatches(book.usfm, chapter, v.verse)
      setDictionaryMatches(matches)
      // Precargar traducciones que ya existan en caché — solo lectura,
      // no gasta nada. Las que no estén cacheadas se traducen recién si
      // el usuario toca "Traducir" en ese término puntual.
      matches.forEach(m => {
        getCachedDictionaryTranslation(m.slug).then(cached => {
          if (cached) setDictionaryTranslations(t => ({ ...t, [m.slug]: cached }))
        })
      })
    } catch { setDictionaryMatches([]) }
    finally { setDictionaryLoading(false) }
  }

  // ── Biblioteca personal (PDF cargados con scripts/biblioteca) ───────────
  async function fetchLibraryMatches(v) {
    setShowLibrary(true)
    setLibraryLoading(true)
    setLibraryError(false)
    setLibraryResult({ alcance: 'versiculo', items: [], ref: null })
    try {
      setLibraryResult(await findLibraryMatches(book.usfm, chapter, v.verse))
    } catch (err) {
      console.error('[library]', err)
      setLibraryError(true)
    } finally { setLibraryLoading(false) }
  }

  async function translateDictionaryItem(entry) {
    setDictionaryTranslations(t => ({ ...t, [entry.slug]: 'loading' }))
    try {
      const translated = await getDictionaryTranslation(entry)
      setDictionaryTranslations(t => ({ ...t, [entry.slug]: translated }))
    } catch {
      setDictionaryTranslations(t => ({ ...t, [entry.slug]: 'error' }))
    }
  }

  function handleQuickNav(e) {
    e.preventDefault()
    const raw = quickNav.trim()
    if (!raw) return

    // Solo número → cambiar capítulo del libro actual
    if (/^\d+$/.test(raw)) {
      const n = parseInt(raw)
      if (n >= 1 && n <= totalChapters) {
        onChapterChange(n); setQuickNav(''); return
      }
      setQuickNavErr(true); setTimeout(() => setQuickNavErr(false), 1200); return
    }

    // Capítulo:Versículo del libro actual → ej: "4:3", "11:28"
    if (/^\d+:\d+$/.test(raw)) {
      const [chapStr, verseStr] = raw.split(':')
      const chapNum  = parseInt(chapStr)
      const verseNum = parseInt(verseStr)
      if (chapNum >= 1 && chapNum <= totalChapters) {
        onChapterChange(chapNum)
        setTargetVerse(verseNum)
        setQuickNav(''); return
      }
      setQuickNavErr(true); setTimeout(() => setQuickNavErr(false), 1200); return
    }

    // Parsear "Libro Capítulo" o "Libro Capítulo:Versículo"
    // Ej: "Juan 3", "1 Corintios 13", "Gálatas 5:22", "Sal 119:1"
    const match = raw.match(/^(.+?)\s+(\d+)(?::(\d+))?$/)
    if (!match) { setQuickNavErr(true); setTimeout(() => setQuickNavErr(false), 1200); return }

    const bookInput = match[1].toLowerCase()
      .normalize('NFD').replace(/[\u0300-\u036f]/g, '') // quitar tildes
    const chapNum = parseInt(match[2])

    // Buscar en BOOKS con matching flexible
    const foundBook = BOOKS.find(b => {
      const norm = b.name.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      return norm === bookInput || norm.startsWith(bookInput)
    })

    if (!foundBook) { setQuickNavErr(true); setTimeout(() => setQuickNavErr(false), 1200); return }

    const maxChap = CHAPTER_COUNT[foundBook.name] ?? 1
    if (chapNum < 1 || chapNum > maxChap) { setQuickNavErr(true); setTimeout(() => setQuickNavErr(false), 1200); return }

    navigateTo(foundBook, chapNum)
    if (match[3]) setTargetVerse(parseInt(match[3]))
    setQuickNav('')
    setShowChapterModal(false)
  }

  // Cerrar context menu al hacer click afuera o presionar Escape
  useEffect(() => {
    function close(e) { setCtxMenu(null) }
    function onKey(e) { if (e.key === 'Escape') setCtxMenu(null) }
    window.addEventListener('click', close)
    window.addEventListener('keydown', onKey)
    return () => { window.removeEventListener('click', close); window.removeEventListener('keydown', onKey) }
  }, [])

  // Inject hover CSS for verse inline actions once
  useEffect(() => {
    const id = 'bible-panel-hover-css'
    if (document.getElementById(id)) return
    const style = document.createElement('style')
    style.id = id
    style.textContent = `
      .verse:hover .verse-inline-actions,
      .verse:focus-within .verse-inline-actions { opacity: 1 !important; pointer-events: auto !important; }
      .verse { position: relative; }
      @keyframes ctx-in { from { opacity: 0; transform: scale(0.95) translateY(-4px); } to { opacity: 1; transform: scale(1) translateY(0); } }
    `
    document.head.appendChild(style)
    return () => { const el = document.getElementById(id); if (el) el.remove() }
  }, [])

  return (
    <div style={{
      display: 'flex', flexDirection: 'column', height: '100%',
      background: 'var(--bg-panel)', borderRight: '1px solid var(--border)',
      overflow: 'hidden', position: 'relative',
    }}>

      {/* ── Modal de capítulos ── */}
      {showChapterModal && (
        <div style={{
          position: 'absolute', top: 0, left: 0, right: 0, bottom: 0,
          zIndex: 50, background: 'var(--bg-panel)',
          display: 'flex', flexDirection: 'column', overflow: 'hidden',
        }}>
          <div style={{
            padding: '10px 12px', borderBottom: '1px solid var(--border)',
            display: 'flex', alignItems: 'center', justifyContent: 'space-between',
            flexShrink: 0,
          }}>
            <span style={{ fontWeight: 700, fontSize: '0.85rem', color: 'var(--text)' }}>
              {book.name} — {totalChapters} capítulos
            </span>
            <button aria-label="Cerrar" onClick={() => setShowChapterModal(false)} style={{
              background: 'none', border: 'none', cursor: 'pointer',
              color: 'var(--text-muted)', fontSize: 16,
            }}>✕</button>
          </div>
          <div style={{
            flex: 1, overflowY: 'auto', padding: '12px',
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(42px, 1fr))',
            gap: 6, alignContent: 'start',
          }}>
            {Array.from({ length: totalChapters }, (_, i) => i + 1).map(n => (
              <button key={n}
                onClick={() => { onChapterChange(n); setShowChapterModal(false) }}
                style={{
                  height: 38, borderRadius: 6, fontSize: '0.82rem', fontWeight: 600,
                  cursor: 'pointer', transition: 'all 0.12s',
                  background: n === chapter ? 'var(--accent)' : 'var(--btn-bg)',
                  border: `1px solid ${n === chapter ? 'var(--accent)' : 'var(--btn-border)'}`,
                  color: n === chapter ? '#fff' : 'var(--text-muted)',
                }}
              >{n}</button>
            ))}
          </div>
        </div>
      )}

      {/* ── Header fijo ── */}
      <div style={{
        flexShrink: 0, background: 'var(--bg-panel)',
        borderBottom: '1px solid var(--border)',
        padding: '0.6rem 0.75rem', display: 'flex', flexDirection: 'column', gap: '6px',
      }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '3px' }}>
          {TRANSLATIONS.map(t => (
            <button
              key={t.key}
              className={`translation-btn${translation === t.key ? ' active' : ''}`}
              onClick={() => onTranslationChange(t.key)}
              style={{ flex: '1 1 auto', minWidth: 0, textAlign: 'center', whiteSpace: 'nowrap' }}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="chapter-nav">
          {/* Historia: atrás */}
          <button aria-label={navHistory.length > 0 ? `← ${navHistory[navHistory.length-1].book.name} ${navHistory[navHistory.length-1].chapter}` : 'Sin historial'} className="nav-btn" onClick={navBack} disabled={navHistory.length === 0}
            title={navHistory.length > 0 ? `← ${navHistory[navHistory.length-1].book.name} ${navHistory[navHistory.length-1].chapter}` : 'Sin historial'}
            style={{ fontSize: '0.7rem', opacity: navHistory.length === 0 ? 0.3 : 1 }}>←</button>
          <button aria-label="Anterior" className="nav-btn" onClick={() => navigateTo(null, chapter - 1)} disabled={chapter <= 1}>‹</button>
          <button
            onClick={() => setShowChapterModal(true)}
            style={{
              flex: 1, background: 'none', border: 'none', cursor: 'pointer',
              overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
              fontSize: 'clamp(0.72rem, 2vw, 0.85rem)',
              fontWeight: 600, color: 'var(--text)',
              padding: '2px 4px', borderRadius: 4,
              transition: 'background 0.12s',
            }}
            onMouseEnter={e => e.currentTarget.style.background = 'var(--bg-hover)'}
            onMouseLeave={e => e.currentTarget.style.background = 'none'}
            title="Ver todos los capítulos"
          >
            {book.name} {chapter} ▾
          </button>
          <button aria-label="Siguiente" className="nav-btn" onClick={() => navigateTo(null, chapter + 1)} disabled={chapter >= totalChapters}>›</button>
          {/* Historia: adelante */}
          <button aria-label={navFuture.length > 0 ? `→ ${navFuture[0].book.name} ${navFuture[0].chapter}` : ''} className="nav-btn" onClick={navForward} disabled={navFuture.length === 0}
            title={navFuture.length > 0 ? `→ ${navFuture[0].book.name} ${navFuture[0].chapter}` : ''}
            style={{ fontSize: '0.7rem', opacity: navFuture.length === 0 ? 0.3 : 1 }}>→</button>
        </div>

        {/* Panel marcadores desplegable */}
        {showBookmarks && (
          <div style={{
            background: 'var(--bg-main)', border: '1px solid var(--border)',
            borderRadius: 7, maxHeight: 180, overflowY: 'auto',
            display: 'flex', flexDirection: 'column',
          }}>
            {bookmarks.length === 0 ? (
              <p style={{ fontSize: '0.72rem', color: 'var(--text-muted)', padding: '8px 10px', margin: 0, fontStyle: 'italic' }}>
                No hay marcadores aún. Seleccioná un versículo y usá el ⭐ que aparece en él.
              </p>
            ) : bookmarks.map((bk, i) => (
              <button key={bk.id || i}
                onClick={() => {
                  const foundBook = BOOKS?.find ? BOOKS.find(b => b.usfm === bk.book_usfm) : null
                  if (foundBook) navigateTo(foundBook, bk.chapter)
                  else navigateTo(null, bk.chapter)
                  setShowBookmarks(false)
                }}
                style={{
                  padding: '6px 10px', background: 'none', border: 'none',
                  borderBottom: '1px solid var(--border)', cursor: 'pointer',
                  display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                  gap: 8, textAlign: 'left',
                }}
                onMouseEnter={e => e.currentTarget.style.background = 'var(--bg-hover)'}
                onMouseLeave={e => e.currentTarget.style.background = 'none'}
              >
                <span style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--accent)' }}>{bk.label}</span>
                <span
                  onClick={async e => {
                    e.stopPropagation()
                    await supabase.from('verse_bookmarks').delete().eq('id', bk.id)
                    setBookmarks(prev => prev.filter(b => b.id !== bk.id))
                  }}
                  style={{ fontSize: '11px', color: 'var(--text-faint)', cursor: 'pointer', flexShrink: 0 }}
                  title="Eliminar marcador"
                >✕</span>
              </button>
            ))}
          </div>
        )}

        {/* Panel referencias cruzadas */}
        {showCrossRefs && (
          <div style={{
            background: 'var(--bg-main)', border: '1px solid var(--border)',
            borderRadius: 7, padding: '8px 10px',
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
              <span style={{ fontSize: '0.68rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                Referencias cruzadas
              </span>
              <button aria-label="Cerrar" onClick={() => setShowCrossRefs(false)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-faint)', fontSize: 13 }}>✕</button>
            </div>
            {crossLoading ? (
              <p style={{ fontSize: '0.72rem', color: 'var(--text-muted)', margin: 0, fontStyle: 'italic' }}>Buscando versículos relacionados…</p>
            ) : crossRefs.length === 0 ? (
              <p style={{ fontSize: '0.72rem', color: 'var(--text-muted)', margin: 0, fontStyle: 'italic' }}>Sin resultados.</p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6, maxHeight: 200, overflowY: 'auto' }}>
                {crossRefs.map((r, i) => (
                  <div key={i} style={{ borderLeft: '2px solid var(--accent)', paddingLeft: 8 }}>
                    <button
                      onClick={() => {
                        const foundBook = BOOKS?.find ? BOOKS.find(b => b.usfm === r.usfm) : null
                        if (foundBook) navigateTo(foundBook, r.chapter)
                        setTargetVerse(r.verse)
                        setShowCrossRefs(false)
                      }}
                      style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 0, color: 'var(--accent)', fontSize: '0.72rem', fontWeight: 700, marginBottom: 2, display: 'block' }}
                    >{r.ref}</button>
                    <p style={{ fontSize: '0.72rem', color: 'var(--text-muted)', margin: 0, lineHeight: 1.45, fontStyle: 'italic' }}>
                      {r.text.slice(0, 120)}{r.text.length > 120 ? '…' : ''}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Panel confesiones/catecismos reformados */}
        {showConfession && (
          <div style={{
            background: 'var(--bg-main)', border: '1px solid var(--border)',
            borderRadius: 7, padding: '8px 10px',
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
              <span style={{ fontSize: '0.68rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                Confesiones reformadas
              </span>
              <button aria-label="Cerrar" onClick={() => setShowConfession(false)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-faint)', fontSize: 13 }}>✕</button>
            </div>
            {confessionLoading ? (
              <p style={{ fontSize: '0.72rem', color: 'var(--text-muted)', margin: 0, fontStyle: 'italic' }}>Buscando en el catecismo…</p>
            ) : confessionMatches.length === 0 ? (
              <p style={{ fontSize: '0.72rem', color: 'var(--text-muted)', margin: 0, fontStyle: 'italic' }}>Sin resultados.</p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10, maxHeight: 260, overflowY: 'auto' }}>
                {confessionMatches.map(m => {
                  const tKey = `${m.doc}:${m.id}`
                  const t = confessionTranslations[tKey]
                  const isEs = t && t !== 'loading' && t !== 'error'
                  const shown = isEs ? t : m
                  return (
                    <div key={tKey} style={{ borderLeft: '2px solid var(--accent)', paddingLeft: 8 }}>
                      <div style={{ fontSize: '0.68rem', fontWeight: 700, color: 'var(--accent)', marginBottom: 2 }}>
                        {m.docName} — {m.label}
                      </div>
                      {shown.question && (
                        <p style={{ fontSize: '0.72rem', color: 'var(--text)', margin: '0 0 3px', fontWeight: 600 }}>
                          {shown.question}
                        </p>
                      )}
                      <p style={{ fontSize: '0.72rem', color: 'var(--text-muted)', margin: 0, lineHeight: 1.45 }}>
                        {shown.answer}
                      </p>
                      <div style={{ marginTop: 4 }}>
                        {isEs ? (
                          <span style={{ fontSize: '0.62rem', color: 'var(--text-faint)', fontStyle: 'italic' }}>
                            Traducido automáticamente
                          </span>
                        ) : t === 'loading' ? (
                          <span style={{ fontSize: '0.68rem', color: 'var(--text-faint)', fontStyle: 'italic' }}>Traduciendo…</span>
                        ) : (
                          <button
                            onClick={() => translateConfessionItem(m)}
                            style={{
                              background: 'none', border: '1px solid var(--border)', borderRadius: 5,
                              cursor: 'pointer', color: 'var(--accent)', fontSize: '0.65rem',
                              padding: '2px 8px', fontWeight: 600,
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

        {/* Panel biblioteca personal */}
        {showLibrary && (
          <div style={{
            background: 'var(--bg-main)', border: '1px solid var(--border)',
            borderRadius: 7, padding: '8px 10px',
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
              <span style={{ fontSize: '0.68rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                Mi biblioteca
              </span>
              <button aria-label="Cerrar" onClick={() => setShowLibrary(false)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-faint)', fontSize: 13 }}>✕</button>
            </div>
            {libraryLoading ? (
              <p style={{ fontSize: '0.72rem', color: 'var(--text-muted)', margin: 0, fontStyle: 'italic' }}>Buscando en tus fuentes…</p>
            ) : libraryError ? (
              <p style={{ fontSize: '0.72rem', color: 'var(--text-muted)', margin: 0, fontStyle: 'italic' }}>No se pudo consultar la biblioteca.</p>
            ) : libraryResult.items.length === 0 ? (
              <p style={{ fontSize: '0.72rem', color: 'var(--text-muted)', margin: 0, fontStyle: 'italic' }}>
                Ninguna de tus fuentes cita este pasaje ni su capítulo.
              </p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10, maxHeight: 320, overflowY: 'auto' }}>
                {libraryResult.alcance === 'capitulo' && (
                  <p style={{ fontSize: '0.65rem', color: 'var(--text-faint)', margin: 0, fontStyle: 'italic' }}>
                    Ninguna fuente cita este versículo puntual. Se muestran citas del capítulo.
                  </p>
                )}
                {libraryResult.items.map(it => {
                  const frag = fragmentoAlrededor(it.texto, libraryResult.ref)
                  const fuente = it.biblioteca_fuentes
                  return (
                    <div key={it.id} style={{ borderLeft: '2px solid var(--accent)', paddingLeft: 8 }}>
                      <div style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--accent)' }}>
                        {fuente?.autor ? `${fuente.autor} — ` : ''}{fuente?.titulo} · p. {it.pagina}
                      </div>
                      {it.seccion && (
                        <div style={{ fontSize: '0.64rem', color: 'var(--text-faint)', marginBottom: 2 }}>{it.seccion}</div>
                      )}
                      <p style={{ fontSize: '0.72rem', color: 'var(--text-muted)', margin: 0, lineHeight: 1.45 }}>
                        {frag.antes && '… '}
                        {frag.marca ? (
                          <>
                            {frag.texto.slice(0, frag.marca[0])}
                            <mark className="lib-cita">{frag.texto.slice(frag.marca[0], frag.marca[1])}</mark>
                            {frag.texto.slice(frag.marca[1])}
                          </>
                        ) : frag.texto}
                        {frag.despues && ' …'}
                      </p>
                      <button
                        onClick={() => setLibraryPage({ fuenteId: it.fuente_id, pagina: it.pagina, titulo: fuente?.titulo, autor: fuente?.autor, seccion: it.seccion, resaltar: libraryResult.ref })}
                        style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--accent)', fontSize: '0.65rem', fontWeight: 600, padding: '2px 0' }}
                      >Leer página completa ↗</button>
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        )}

        {/* Panel diccionario bíblico (Easton's / Smith's) */}
        {showDictionary && (
          <div style={{
            background: 'var(--bg-main)', border: '1px solid var(--border)',
            borderRadius: 7, padding: '8px 10px',
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
              <span style={{ fontSize: '0.68rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                Diccionario bíblico
              </span>
              <button aria-label="Cerrar" onClick={() => setShowDictionary(false)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-faint)', fontSize: 13 }}>✕</button>
            </div>
            {dictionaryLoading ? (
              <p style={{ fontSize: '0.72rem', color: 'var(--text-muted)', margin: 0, fontStyle: 'italic' }}>Buscando términos…</p>
            ) : dictionaryMatches.length === 0 ? (
              <p style={{ fontSize: '0.72rem', color: 'var(--text-muted)', margin: 0, fontStyle: 'italic' }}>Sin resultados.</p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10, maxHeight: 280, overflowY: 'auto' }}>
                {dictionaryMatches.map(entry => {
                  const t = dictionaryTranslations[entry.slug]
                  const isEs = t && t !== 'loading' && t !== 'error'
                  const englishText = entry.definitions.map(d => d.text).join('\n\n')
                  return (
                    <div key={entry.slug} style={{ borderLeft: '2px solid var(--accent)', paddingLeft: 8 }}>
                      <div style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--accent)', marginBottom: 2 }}>
                        {isEs ? t.term : entry.name}
                      </div>
                      <p style={{ fontSize: '0.72rem', color: 'var(--text-muted)', margin: 0, lineHeight: 1.45, whiteSpace: 'pre-line' }}>
                        {isEs ? t.definition : englishText}
                      </p>
                      {entry.refs?.length > 0 && (
                        <p style={{ fontSize: '0.65rem', color: 'var(--text-faint)', margin: '4px 0 0', fontStyle: 'italic' }}>
                          Ref.: {entry.refs.slice(0, 6).join('; ')}{entry.refs.length > 6 ? '…' : ''}
                        </p>
                      )}
                      <div style={{ marginTop: 4 }}>
                        {isEs ? (
                          <span style={{ fontSize: '0.62rem', color: 'var(--text-faint)', fontStyle: 'italic' }}>
                            Traducido automáticamente
                          </span>
                        ) : t === 'loading' ? (
                          <span style={{ fontSize: '0.68rem', color: 'var(--text-faint)', fontStyle: 'italic' }}>Traduciendo…</span>
                        ) : (
                          <button
                            onClick={() => translateDictionaryItem(entry)}
                            style={{
                              background: 'none', border: '1px solid var(--border)', borderRadius: 5,
                              cursor: 'pointer', color: 'var(--accent)', fontSize: '0.65rem',
                              padding: '2px 8px', fontWeight: 600,
                            }}
                          >
                            {t === 'error' ? 'Reintentar traducción' : '🌐 Traducir al español'}
                          </button>
                        )}
                      </div>
                    </div>
                  )
                })}
                {/* Atribución obligatoria por la licencia CC BY 4.0 del dataset —
                    ver /public/bible-dictionary/CREDITS.md. No quitar. */}
                <p style={{ fontSize: '0.58rem', color: 'var(--text-faint)', margin: '2px 0 0', lineHeight: 1.3 }}>
                  Easton's &amp; Smith's Bible Dictionaries (dominio público) · dataset: neuu-org/bible-dictionary-dataset (CC BY 4.0)
                </p>
              </div>
            )}
          </div>
        )}

        {/* Input navegación rápida */}
        <form onSubmit={handleQuickNav} style={{ display: 'flex', gap: 4 }}>
          <input
            value={quickNav}
            onChange={e => { setQuickNav(e.target.value); setQuickNavErr(false) }}
            placeholder="Ej: 43 · Juan 3 · Gál 5:22..."
            style={{
              flex: 1, padding: '4px 8px', fontSize: '0.75rem',
              background: quickNavErr ? 'rgba(239,68,68,0.1)' : 'var(--bg-main)',
              border: `1px solid ${quickNavErr ? 'var(--danger)' : 'var(--btn-border)'}`,
              borderRadius: 5, color: 'var(--text)', outline: 'none',
              transition: 'border-color 0.2s, background 0.2s',
            }}
          />
          <button aria-label="Siguiente" type="submit" style={{
            padding: '4px 8px', borderRadius: 5, fontSize: '0.75rem',
            background: 'var(--accent)', border: 'none',
            color: '#fff', cursor: 'pointer', flexShrink: 0,
          }}>→</button>
        </form>

        <div className="font-size-controls">
          <button aria-label="Achicar letra" className="font-btn" onClick={() => setFontSize(f => Math.max(11, f - 1))}
            disabled={fontSize <= 11} title="Achicar letra">A−</button>
          <span className="font-size-label">{fontSize}px</span>
          <button aria-label="Agrandar letra" className="font-btn" onClick={() => setFontSize(f => Math.min(28, f + 1))}
            disabled={fontSize >= 28} title="Agrandar letra">A+</button>
          <button aria-label={highlightMode ? 'Salir del modo resaltador' : 'Modo resaltador — clic en un versículo para resaltar'}
            className={highlightMode ? 'font-btn font-btn--highlight-active' : 'font-btn'}
            onClick={() => setHighlightMode(m => !m)}
            title={highlightMode ? 'Salir del modo resaltador' : 'Modo resaltador — clic en un versículo para resaltar'}
          >
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/>
            </svg>
          </button>
          <button aria-label={selectedVerse || selectedVerses.length > 0 ? 'Agregar nota al versículo' : 'Seleccioná un versículo primero'}
            className="font-btn"
            onClick={openNoteEditor}
            disabled={!selectedVerse && selectedVerses.length === 0}
            title={selectedVerse || selectedVerses.length > 0 ? 'Agregar nota al versículo' : 'Seleccioná un versículo primero'}
          >
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>
            </svg>
          </button>
          {/* Marcadores */}
          <button
            className={`font-btn${showBookmarks ? ' font-btn--highlight-active' : ''}`}
            onClick={() => setShowBookmarks(b => !b)}
            title="Marcadores"
            style={{ position: 'relative', color: bookmarks.length > 0 ? undefined : 'var(--text-faint)', opacity: bookmarks.length > 0 ? 1 : 0.4 }}
          >
            ★
            {bookmarks.length > 0 && (
              <span style={{
                position: 'absolute', top: -3, right: -3,
                background: 'var(--accent)', color: '#fff',
                borderRadius: '50%', fontSize: '8px', width: 13, height: 13,
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                fontWeight: 700, lineHeight: 1,
              }}>{bookmarks.length > 9 ? '9+' : bookmarks.length}</span>
            )}
          </button>

          <button aria-label="Ver todas las notas"
            className="font-btn"
            onClick={() => setNotesListOpen(true)}
            title="Ver todas las notas"
          >
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <line x1="8" y1="6" x2="21" y2="6"/><line x1="8" y1="12" x2="21" y2="12"/>
              <line x1="8" y1="18" x2="21" y2="18"/>
              <line x1="3" y1="6" x2="3.01" y2="6"/><line x1="3" y1="12" x2="3.01" y2="12"/>
              <line x1="3" y1="18" x2="3.01" y2="18"/>
            </svg>
          </button>
          {onOpenComparison && (
            <button aria-label={selectedVerse ? 'Comparar traducciones' : 'Seleccioná un versículo primero'}
              className={`font-btn compare-btn${selectedVerse ? ' compare-btn--active' : ''}`}
              onClick={() => selectedVerse && onOpenComparison()}
              disabled={!selectedVerse}
              title={selectedVerse ? 'Comparar traducciones' : 'Seleccioná un versículo primero'}
            >
              ⇄
            </button>
          )}
        </div>
      </div>

      {/* ── Versículos del capítulo actual ── */}
      <div ref={scrollContainerRef} style={{ flex: 1, overflowY: 'auto', minHeight: 0 }}>
        {loading && (
          <div className="bible-loading" role="status" aria-label="Cargando capítulo" style={{ padding: '1rem 1.1rem' }}>
            {[94, 100, 78, 96, 66, 90].map((w, i) => (
              <div key={i} className="skeleton" style={{ height: 14, width: `${w}%`, marginBottom: 14 }} />
            ))}
          </div>
        )}
        {error && <div className="bible-error">{error}</div>}

        <div className="verses-list">
          {verses.map(v => {
            const isMultiSelected = isVerseSelected(v)
            const isSingleSelected = selectedVerse?.verse === v.verse && selectedVerses.length <= 1
            const hlLevel = highlights[v.verse] || 0
            return (
              <div
                key={v.verse}
                ref={isSingleSelected ? selectedVerseRef : null}
                className={`verse${isSingleSelected || isMultiSelected ? ' active' : ''}`}
                onClick={() => handleVerseClick(v)}
                onContextMenu={e => {
                  e.preventDefault()
                  e.stopPropagation()
                  if (!isVerseSelected(v) && selectedVerse?.verse !== v.verse) {
                    setSelectedVerses([v])
                    onSelectVerse(v)
                  }
                  setCtxMenu({ x: e.clientX, y: e.clientY, verse: v })
                }}
                style={{
                  fontSize: `${fontSize}px`,
                  cursor: highlightMode ? 'default' : 'pointer',
                  background: isMultiSelected
                    ? 'var(--verse-active-bg)'
                    : hlLevel > 0 ? HL_BG[hlLevel] : undefined,
                  borderLeft: isMultiSelected
                    ? '3px solid var(--accent)'
                    : hlLevel > 0 ? `3px solid ${HL_BORDER[hlLevel]}` : '3px solid transparent',
                  paddingLeft: '6px',
                  transition: 'background 0.2s, border-color 0.2s',
                }}
              >
                {(() => {
                  const note = getVerseNote(v.verse)
                  return note ? (
                    <span
                      onClick={e => { e.stopPropagation(); openNoteViewer(note) }}
                      title="Ver nota"
                      style={{
                        display: 'inline-flex', alignItems: 'center',
                        marginRight: 4, cursor: 'pointer', color: 'var(--accent)',
                        opacity: 0.85, flexShrink: 0, verticalAlign: 'middle',
                      }}
                    >
                      <svg width="11" height="11" viewBox="0 0 24 24" fill="currentColor" stroke="none">
                        <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>
                      </svg>
                    </span>
                  ) : null
                })()}
                <span className="verse-num">{v.verse}</span>
                <span className="verse-text">{v.text}</span>
                <span
                  className="verse-inline-actions"
                  style={{ position: 'absolute', top: 4, right: 4, display: 'inline-flex', gap: 6, padding: '1px 5px', background: 'var(--bg-panel)', border: '1px solid var(--border)', borderRadius: 6, boxShadow: 'var(--shadow-1)', opacity: 0, pointerEvents: 'none', transition: 'opacity 0.15s' }}
                >
                  <button aria-label={isBookmarked(v.verse) ? 'Quitar marcador' : 'Marcar'}
                    onClick={e => { e.stopPropagation(); toggleBookmark(v) }}
                    title={isBookmarked(v.verse) ? 'Quitar marcador' : 'Marcar'}
                    style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: '15px', padding: '1px 3px', color: isBookmarked(v.verse) ? '#f0c040' : '#888', opacity: isBookmarked(v.verse) ? 1 : 0.6, lineHeight: 1 }}
                  >★</button>
                  <button aria-label="Versículos relacionados"
                    onClick={e => { e.stopPropagation(); fetchCrossRefs(v) }}
                    title="Versículos relacionados"
                    style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: '14px', padding: '1px 3px', color: 'var(--text-faint)', lineHeight: 1 }}
                  >🔗</button>
                  {confessionVerses.has(v.verse) && (
                    <button aria-label="Ver en confesiones reformadas"
                      onClick={e => { e.stopPropagation(); fetchConfessionMatches(v) }}
                      title="Ver en confesiones reformadas"
                      style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: '14px', padding: '1px 3px', color: 'var(--text-faint)', lineHeight: 1 }}
                    >📜</button>
                  )}
                  {dictionaryVerses.has(v.verse) && (
                    <button aria-label="Ver en diccionario bíblico"
                      onClick={e => { e.stopPropagation(); fetchDictionaryMatches(v) }}
                      title="Ver en diccionario bíblico"
                      style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: '14px', padding: '1px 3px', color: 'var(--text-faint)', lineHeight: 1 }}
                    >📖</button>
                  )}
                </span>
              </div>
            )
          })}
        </div>

      </div>


      {/* ── Zona inferior: Strong + Barra de acciones ── */}
      {selectedVerses.length > 0 && (
        <div style={{ flexShrink: 0, borderTop: '1px solid var(--border)' }}>

          {/* Panel Strong — solo cuando showStrong está activo */}
          {showStrong && strongEntries.length > 0 && (
            <div style={{
              background: 'var(--bg-main)',
              borderBottom: '1px solid var(--border)',
              maxHeight: expandedStrong ? '240px' : '88px',
              transition: 'max-height 0.2s ease',
              overflow: 'hidden',
            }}>
              {/* Chips */}
              <div style={{
                display: 'flex', gap: '5px', padding: '6px 8px',
                overflowX: 'auto', overflowY: 'hidden', scrollbarWidth: 'thin',
              }}>
                {strongEntries.map(entry => (
                  <button
                    key={entry.id}
                    onClick={() => setExpandedStrong(prev => prev === entry.id ? null : entry.id)}
                    style={{
                      flexShrink: 0, padding: '4px 8px',
                      background: expandedStrong === entry.id ? 'var(--accent)' : 'var(--btn-bg)',
                      border: '1px solid var(--btn-border)',
                      borderRadius: '6px', cursor: 'pointer',
                      textAlign: 'left', lineHeight: 1.3,
                      color: expandedStrong === entry.id ? '#fff' : 'var(--text)',
                    }}
                  >
                    <div style={{ fontSize: '13px', fontFamily: 'serif' }}>{entry.w || entry.id}</div>
                    <div style={{ fontSize: '9px', opacity: 0.7, fontStyle: 'italic' }}>{entry.t}</div>
                    <div style={{ fontSize: '10px', fontWeight: 600 }}>{entry.g}</div>
                  </button>
                ))}
              </div>

              {/* Definición expandida */}
              {expandedStrong && (() => {
                const e = strongEntries.find(x => x.id === expandedStrong)
                if (!e) return null
                return (
                  <div style={{
                    padding: '6px 10px 8px',
                    borderTop: '1px solid var(--border-subtle)',
                    overflowY: 'auto', maxHeight: '150px',
                  }}>
                    <div style={{ display: 'flex', alignItems: 'baseline', gap: '6px', marginBottom: '4px' }}>
                      <span style={{ fontSize: '16px', fontFamily: 'serif' }}>{e.w}</span>
                      <span style={{ fontSize: '11px', fontStyle: 'italic', color: 'var(--text-muted)' }}>{e.t}</span>
                      <span style={{ fontSize: '10px', color: 'var(--accent)', fontWeight: 700 }}>{e.id}</span>
                    </div>
                    <div style={{ fontSize: '11px', color: 'var(--text)', whiteSpace: 'pre-wrap', lineHeight: 1.5 }}>
                      {e.d || e.g}
                    </div>
                  </div>
                )
              })()}
            </div>
          )}

          {/* Barra de acciones */}
          <div style={{
            background: 'var(--bg-panel)',
            padding: '8px 10px',
            display: 'flex', gap: '6px', alignItems: 'center',
          }}>
            {/* Contador */}
            <span style={{
              fontSize: '11px', fontWeight: 700, color: 'var(--accent)',
              background: 'var(--verse-active-bg)', borderRadius: '4px',
              padding: '2px 7px', flexShrink: 0,
            }}>
              {selectedVerses.length} vers.
            </span>

            {/* Insertar */}
            <button
              onClick={insertMultiple}
              style={{
                flex: 1, padding: '6px 8px',
                background: 'var(--accent)', border: 'none',
                borderRadius: '6px', color: '#fff',
                fontSize: '12px', fontWeight: 600, cursor: 'pointer',
                display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '5px',
              }}
            >
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/>
              </svg>
              Insertar
            </button>

            {/* Heb/Gr */}
            {strongEntries.length > 0 && (
              <button
                onClick={() => setShowStrong(s => !s)}
                style={{
                  flexShrink: 0, padding: '6px 10px',
                  background: showStrong ? 'var(--accent)' : 'var(--btn-bg)',
                  border: '1px solid var(--btn-border)',
                  borderRadius: '6px',
                  color: showStrong ? '#fff' : 'var(--text)',
                  fontSize: '12px', fontWeight: 600, cursor: 'pointer',
                }}
              >
                Heb/Gr
              </button>
            )}

            {/* Limpiar */}
            <button aria-label="Quitar"
              onClick={clearSelection}
              style={{
                padding: '6px 8px', background: 'none',
                border: '1px solid var(--btn-border)', borderRadius: '6px',
                color: 'var(--text-muted)', fontSize: '12px', cursor: 'pointer',
                flexShrink: 0,
              }}
            >
              ✕
            </button>
          </div>
        </div>
      )}

      {/* ── Modal de notas ── */}
      {noteModal && <NoteModal
        modal={noteModal}
        onSave={saveNote}
        onDelete={deleteNote}
        onClose={() => setNoteModal(null)}
      />}

      {notesListOpen && (
        <NotesListModal
          onClose={() => setNotesListOpen(false)}
          translationFile={TRANSLATIONS.find(t => t.key === translation)?.file || '/bibles/lbla.json'}
          onOpenNote={n => {
            setNotesListOpen(false)
            const ref = n.verse_start === n.verse_end
              ? `${USFM_TO_NAME[n.book_usfm] || n.book_usfm} ${n.chapter}:${n.verse_start}`
              : `${USFM_TO_NAME[n.book_usfm] || n.book_usfm} ${n.chapter}:${n.verse_start}-${n.verse_end}`
            setNoteModal({ mode: 'view', note: n, verseStart: n.verse_start, verseEnd: n.verse_end, ref })
          }}
        />
      )}

      {/* ── Context Menu ── */}
      {ctxMenu && (() => {
        const v       = ctxMenu.verse
        const hlLevel = highlights[v.verse] || 0
        const bkd     = isBookmarked(v.verse)
        const note    = getVerseNote(v.verse)
        const ref     = `${book.name} ${chapter}:${v.verse}`
        const menuW = 210

        const item = (icon, label, onClick, color) => (
          <button key={label}
            onClick={e => { e.stopPropagation(); onClick(); setCtxMenu(null) }}
            style={{
              display: 'flex', alignItems: 'center', gap: 10,
              width: '100%', padding: '7px 14px',
              background: 'none', border: 'none', cursor: 'pointer',
              color: color || 'var(--text)', fontSize: '0.79rem', textAlign: 'left',
              transition: 'background 0.1s',
            }}
            onMouseEnter={e => e.currentTarget.style.background = 'var(--bg-hover)'}
            onMouseLeave={e => e.currentTarget.style.background = 'none'}
          >
            <span style={{ fontSize: '13px', width: 18, textAlign: 'center', flexShrink: 0 }}>{icon}</span>
            <span>{label}</span>
          </button>
        )

        const sep = (label) => (
          <div key={label} style={{ padding: '5px 14px 2px', fontSize: '0.6rem', fontWeight: 700, color: 'var(--text-faint)', textTransform: 'uppercase', letterSpacing: '0.07em' }}>{label}</div>
        )

        return (
          <ContextMenuBox x={ctxMenu.x} y={ctxMenu.y} minWidth={menuW}>
            {/* Ref header */}
            <div style={{ padding: '8px 14px 6px', borderBottom: '1px solid var(--border)', fontSize: '0.72rem', fontWeight: 700, color: 'var(--accent)' }}>
              {ref}
            </div>

            {/* Resaltado */}
            {sep('Resaltado')}
            <div style={{ display: 'flex', gap: 5, padding: '4px 14px 8px' }}>
              {[
                { level: 0, bg: 'var(--btn-bg)',         icon: '✕', title: 'Sin resaltado' },
                { level: 1, bg: 'rgba(234,179,8,0.2)',   icon: '▓', title: 'Leve' },
                { level: 2, bg: 'rgba(234,179,8,0.5)',   icon: '▓', title: 'Medio' },
                { level: 3, bg: 'rgba(234,179,8,0.85)',  icon: '▓', title: 'Fuerte' },
              ].map(({ level, bg, icon, title }) => (
                <button key={level}
                  onClick={async e => {
                    e.stopPropagation()
                    setCtxMenu(null)
                    clearSelection()
                    const current = highlights[v.verse] || 0
                    if (current === level) return
                    // Aplicar nivel exacto: primero quitar el actual, luego subir hasta el target
                    // La forma más directa: setear directo en Supabase y actualizar estado local
                    try {
                      const { data: { user } } = await supabase.auth.getUser()
                      if (!user) return
                      if (level === 0) {
                        await supabase.from('verse_highlights').delete()
                          .eq('user_id', user.id).eq('book_usfm', book.usfm)
                          .eq('chapter', chapter).eq('verse', v.verse)
                        setHighlights(prev => { const n = { ...prev }; delete n[v.verse]; return n })
                      } else {
                        await supabase.from('verse_highlights').upsert({
                          user_id: user.id, book_usfm: book.usfm,
                          chapter, verse: v.verse, level,
                        }, { onConflict: 'user_id,book_usfm,chapter,verse' })
                        setHighlights(prev => ({ ...prev, [v.verse]: level }))
                      }
                    } catch (err) { console.error('[setHighlight]', err) }
                  }}
                  title={title}
                  style={{
                    flex: 1, height: 26, borderRadius: 5, cursor: 'pointer',
                    border: `2px solid ${hlLevel === level ? 'var(--accent)' : 'var(--border)'}`,
                    background: bg, fontSize: '11px',
                    color: level === 0 ? 'var(--text-muted)' : '#7a6010',
                  }}
                >{icon}</button>
              ))}
            </div>

            {/* Acciones */}
            {sep('Acciones')}
            {item(note ? '✏️' : '📝', note ? 'Editar nota' : 'Agregar nota', () => {
              setSelectedVerses([v]); onSelectVerse(v)
              setTimeout(openNoteEditor, 50)
            })}
            {item(bkd ? '⭐' : '☆', bkd ? 'Quitar marcador' : 'Marcar versículo', () => toggleBookmark(v))}
            {item('🔗', 'Versículos relacionados', () => fetchCrossRefs(v))}
            {confessionVerses.has(v.verse) && item('📜', 'Ver en confesiones reformadas', () => fetchConfessionMatches(v))}
            {dictionaryVerses.has(v.verse) && item('📖', 'Diccionario', () => fetchDictionaryMatches(v))}
            {item('📚', 'Qué dice mi biblioteca', () => fetchLibraryMatches(v))}
            {item('📋', 'Copiar texto', () => {
              navigator.clipboard?.writeText(`${v.text.replace(/<[^>]*>/g,'')} — ${ref}`).catch(() => {})
            })}
            {editor && item('➕', 'Insertar en sermón', () => {
              editor.chain().focus().insertContent(
                `<blockquote><strong>${v.verse}</strong> ${v.text.replace(/<[^>]*>/g,'')}<br/><strong>${ref}</strong></blockquote>`
              ).run()
            })}
            {onRunExegesis && item('🔬', 'Canvas exegético', () => onRunExegesis(ref, v.text.replace(/<[^>]*>/g,'')))}
          </ContextMenuBox>
        )
      })()}


      {libraryPage && <LibraryPageModal {...libraryPage} editor={editor} onClose={() => setLibraryPage(null)} />}

    </div>
  )
}

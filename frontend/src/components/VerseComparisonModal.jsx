import { useDialog } from '../hooks/useDialog'
import { sanitizeHtml } from '../utils/sanitizeHtml'
import { useState, useEffect } from 'react'

const TRANSLATIONS = [
  { key: 'nbla',   label: 'NBLA',   file: '/bibles/nbla.json'   },
  { key: 'ntv',    label: 'NTV',    file: '/bibles/ntv.json'    },
  { key: 'rv1960', label: 'RV1960', file: '/bibles/rv1960.json' },
  { key: 'nvi',    label: 'NVI',    file: '/bibles/nvi.json'    },
  { key: 'lbla',   label: 'LBLA',   file: '/bibles/lbla.json'   },
]

const cache = {}

async function loadTranslation(file) {
  if (cache[file]) return cache[file]
  const res = await fetch(file)
  if (!res.ok) throw new Error(`No se pudo cargar ${file}`)
  cache[file] = await res.json()
  return cache[file]
}

function buildRefLabel(bookName, chapter, verseNumbers) {
  const sorted = [...verseNumbers].sort((a, b) => a - b)
  const groups = []
  let start = sorted[0], end = sorted[0]
  for (let i = 1; i < sorted.length; i++) {
    if (sorted[i] === end + 1) { end = sorted[i] }
    else {
      groups.push(start === end ? `${start}` : `${start}-${end}`)
      start = sorted[i]; end = sorted[i]
    }
  }
  groups.push(start === end ? `${start}` : `${start}-${end}`)
  return `${bookName} ${chapter}:${groups.join(', ')}`
}

// verses: array de { verse: number, text: string }
export default function VerseComparisonModal({ book, chapter, verses, editor, onClose }) {
  const dialogRef = useDialog({ onClose, label: 'Comparación de traducciones' })
  const [selected, setSelected] = useState(TRANSLATIONS.map(t => t.key))
  const [texts, setTexts]       = useState({})
  const [loading, setLoading]   = useState(false)
  const [inserted, setInserted] = useState(false)

  const verseNums = verses.map(v => v.verse)
  const reference = verses.length > 0
    ? buildRefLabel(book.name, chapter, verseNums)
    : ''

  // Cerrar con Escape
  useEffect(() => {
    const handler = (e) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [onClose])

  // Cargar todas las traducciones para todos los versículos seleccionados
  useEffect(() => {
    if (!verses.length || !book) return
    setLoading(true)
    setTexts({})

    Promise.all(
      TRANSLATIONS.map(async (t) => {
        try {
          const data     = await loadTranslation(t.file)
          const chapData = data?.[book.usfm]?.[String(chapter)]
          if (!chapData) return [t.key, null]

          const parts = verseNums
            .sort((a, b) => a - b)
            .map(n => {
              const txt = chapData[String(n)]
              return txt ? `<strong>${n}</strong> ${txt.replace(/<[^>]*>/g, '')}` : null
            })
            .filter(Boolean)

          return [t.key, parts.length > 0 ? parts.join(' ') : null]
        } catch {
          return [t.key, null]
        }
      })
    ).then(entries => {
      setTexts(Object.fromEntries(entries))
      setLoading(false)
    })
  }, [book, chapter, JSON.stringify(verseNums)])

  function toggleTrans(key) {
    setSelected(prev =>
      prev.includes(key)
        ? prev.length > 1 ? prev.filter(k => k !== key) : prev
        : [...prev, key]
    )
  }

  function insertComparison() {
    if (!editor) return
    const lines = TRANSLATIONS
      .filter(t => selected.includes(t.key) && texts[t.key])
      .map(t => `<strong>${t.label}:</strong> ${texts[t.key]}`)
      .join('<br/>')
    editor.chain().focus().insertContent(
      `<blockquote><strong>${reference} — Comparación</strong><br/>${lines}</blockquote>`
    ).run()
    setInserted(true)
    setTimeout(() => { setInserted(false); onClose() }, 800)
  }

  return (
    <div className="comparison-overlay" onClick={onClose}>
      <div ref={dialogRef} className="comparison-modal" onClick={e => e.stopPropagation()}>

        <div className="comparison-header">
          <div>
            <div className="comparison-title">Comparación de traducciones</div>
            <div className="comparison-ref">{reference}</div>
          </div>
          <button aria-label="Cerrar" className="comparison-close" onClick={onClose}>✕</button>
        </div>

        <div className="comparison-trans-selector">
          {TRANSLATIONS.map(t => (
            <button
              key={t.key}
              className={`comparison-trans-btn${selected.includes(t.key) ? ' active' : ''}`}
              onClick={() => toggleTrans(t.key)}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="comparison-results">
          {loading ? (
            <div className="comparison-loading">Cargando traducciones...</div>
          ) : (
            TRANSLATIONS.filter(t => selected.includes(t.key)).map(t => (
              <div key={t.key} className="comparison-row">
                <div className="comparison-trans-label">{t.label}</div>
                <div className="comparison-verse-text">
                  {texts[t.key]
                    ? <span dangerouslySetInnerHTML={{ __html: sanitizeHtml(texts[t.key]) }} />
                    : <span className="comparison-missing">No disponible</span>
                  }
                </div>
              </div>
            ))
          )}
        </div>

        {editor && (
          <div className="comparison-footer">
            <button
              className="comparison-insert-btn"
              onClick={insertComparison}
              disabled={loading || inserted}
            >
              {inserted ? 'Insertado ✓' : '↩ Insertar en sermón'}
            </button>
          </div>
        )}

      </div>
    </div>
  )
}

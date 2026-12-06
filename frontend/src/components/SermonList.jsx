import { useDialog } from '../hooks/useDialog'
import { useState, useEffect, useCallback, useRef } from 'react'
import { listSermons, deleteSermon, searchSermons, loadSermon } from '../services/sermons'
import { supabase } from '../lib/supabase'
import { saveAs } from 'file-saver'

// ── Iconos ────────────────────────────────────────────────────────────────────
const IconPlus = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
    <line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>
  </svg>
)
const IconTrash = () => (
  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <polyline points="3 6 5 6 21 6"/>
    <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/>
  </svg>
)
const IconX = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
    <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
  </svg>
)
const IconFile = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
    <polyline points="14 2 14 8 20 8"/>
  </svg>
)
const IconSeries = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/>
    <rect x="14" y="14" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/>
  </svg>
)
const IconEdit2 = () => (
  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/>
    <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>
  </svg>
)
const IconLockOpen = () => (
  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <rect x="3" y="11" width="18" height="11" rx="2" ry="2"/>
    <path d="M7 11V7a5 5 0 0 1 9.9-1"/>
  </svg>
)
const IconLockClosed = () => (
  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <rect x="3" y="11" width="18" height="11" rx="2" ry="2"/>
    <path d="M7 11V7a5 5 0 0 1 10 0v4"/>
  </svg>
)

const IconChevron = ({ open }) => (
  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"
    style={{ transform: open ? 'rotate(90deg)' : 'rotate(0deg)', transition: 'transform 0.2s' }}>
    <polyline points="9 18 15 12 9 6"/>
  </svg>
)

// ── Helpers ───────────────────────────────────────────────────────────────────
function formatDate(iso) {
  const d = new Date(iso)
  const now = new Date()
  const diffMs = now - d
  const diffMin = Math.floor(diffMs / 60000)
  const diffH   = Math.floor(diffMin / 60)
  const diffD   = Math.floor(diffH / 24)
  if (diffMin < 1)  return 'Ahora mismo'
  if (diffMin < 60) return `Hace ${diffMin} min`
  if (diffH < 24)   return `Hace ${diffH}h`
  if (diffD === 1)  return 'Ayer'
  if (diffD < 7)    return `Hace ${diffD} días`
  return d.toLocaleDateString('es-AR', { day: 'numeric', month: 'short', year: 'numeric' })
}

const COLOR_PRESETS = [
  '#3b82f6','#8b5cf6','#ec4899','#ef4444',
  '#f97316','#eab308','#22c55e','#14b8a6',
]

// ── Servicios de series ───────────────────────────────────────────────────────
async function fetchSeries(userId) {
  const { data, error } = await supabase
    .from('series')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
  if (error) throw error
  return data
}

async function fetchSermonSeriesLinks(userId) {
  // Traer todos los links de sermon_series para este usuario
  const { data, error } = await supabase
    .from('sermon_series')
    .select('sermon_id, series_id, series(user_id)')
  if (error) throw error
  return data.filter(d => d.series?.user_id === userId)
}

async function createSeries(userId, nombre, descripcion, color, fechaInicio, fechaFin) {
  const { data, error } = await supabase
    .from('series')
    .insert({ user_id: userId, nombre, descripcion: descripcion || null, color,
      fecha_inicio: fechaInicio || null, fecha_fin: fechaFin || null })
    .select().single()
  if (error) throw error
  return data
}

async function updateSeries(id, nombre, descripcion, color, fechaInicio, fechaFin) {
  const { error } = await supabase
    .from('series')
    .update({ nombre, descripcion: descripcion || null, color,
      fecha_inicio: fechaInicio || null, fecha_fin: fechaFin || null })
    .eq('id', id)
  if (error) throw error
}

async function deleteSeries(id) {
  const { error } = await supabase.from('series').delete().eq('id', id)
  if (error) throw error
}

async function addSermonToSeries(sermonId, seriesId) {
  const { error } = await supabase
    .from('sermon_series')
    .upsert({ sermon_id: sermonId, series_id: seriesId })
  if (error) throw error
}

async function removeSermonFromSeries(sermonId, seriesId) {
  const { error } = await supabase
    .from('sermon_series')
    .delete()
    .eq('sermon_id', sermonId)
    .eq('series_id', seriesId)
  if (error) throw error
}

// ── Modal de crear/editar serie ───────────────────────────────────────────────
function SeriesFormModal({ userId, existing, onSave, onClose }) {
  const dialogRef = useDialog({ onClose, label: existing ? 'Editar serie' : 'Nueva serie' })
  const [nombre, setNombre]           = useState(existing?.nombre || '')
  const [descripcion, setDescripcion] = useState(existing?.descripcion || '')
  const [color, setColor]             = useState(existing?.color || '#3b82f6')
  const [fechaInicio, setFechaInicio] = useState(existing?.fecha_inicio || '')
  const [fechaFin, setFechaFin]       = useState(existing?.fecha_fin || '')
  const [loading, setLoading]         = useState(false)
  const [error, setError]             = useState('')

  async function handleSubmit(e) {
    e.preventDefault()
    if (!nombre.trim()) { setError('El nombre es obligatorio'); return }
    setLoading(true)
    try {
      if (existing) {
        await updateSeries(existing.id, nombre.trim(), descripcion, color, fechaInicio, fechaFin)
        onSave({ ...existing, nombre: nombre.trim(), descripcion, color, fecha_inicio: fechaInicio, fecha_fin: fechaFin })
      } else {
        const s = await createSeries(userId, nombre.trim(), descripcion, color, fechaInicio, fechaFin)
        onSave(s)
      }
    } catch (err) {
      setError('Error guardando serie')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div style={{
      position: 'fixed', inset: 0, zIndex: 10001,
      background: 'rgba(0,0,0,0.7)',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      padding: 20,
    }} onClick={onClose}>
      <div ref={dialogRef} style={{
        background: 'var(--bg-panel)', border: '1px solid var(--border)',
        borderRadius: 12, width: '100%', maxWidth: 420, padding: '1.5rem',
        boxShadow: '0 24px 64px rgba(0,0,0,0.5)',
      }} onClick={e => e.stopPropagation()}>

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem' }}>
          <span style={{ fontWeight: 700, fontSize: '0.9rem', color: 'var(--text)' }}>
            {existing ? 'Editar serie' : 'Nueva serie'}
          </span>
          <button aria-label="Cerrar" onClick={onClose} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)' }}>
            <IconX />
          </button>
        </div>

        {error && (
          <div style={{ padding: '8px 12px', borderRadius: 6, marginBottom: 12,
            background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.3)',
            color: 'var(--danger-soft)', fontSize: '0.8rem' }}>{error}</div>
        )}

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>

          <div>
            <label style={labelStyle}>Nombre *</label>
            <input value={nombre} onChange={e => setNombre(e.target.value)}
              placeholder="Ej: Serie Romanos 2024" style={inputStyle} />
          </div>

          <div>
            <label style={labelStyle}>Descripción</label>
            <textarea value={descripcion} onChange={e => setDescripcion(e.target.value)}
              placeholder="Descripción opcional..."
              rows={2}
              style={{ ...inputStyle, resize: 'vertical', fontFamily: 'inherit' }} />
          </div>

          <div>
            <label style={labelStyle}>Color identificador</label>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
              {COLOR_PRESETS.map(c => (
                <button key={c} type="button" aria-label={`Color ${c}`} aria-pressed={color === c} onClick={() => setColor(c)}
                  style={{
                    width: 24, height: 24, borderRadius: '50%', background: c, border: 'none',
                    cursor: 'pointer', flexShrink: 0,
                    outline: color === c ? `3px solid ${c}` : 'none',
                    outlineOffset: 2,
                    transition: 'outline 0.1s',
                  }} />
              ))}
              <input type="color" value={color} onChange={e => setColor(e.target.value)}
                style={{ width: 24, height: 24, borderRadius: '50%', border: 'none', cursor: 'pointer', padding: 0 }} />
            </div>
          </div>

          <div style={{ display: 'flex', gap: 10 }}>
            <div style={{ flex: 1 }}>
              <label style={labelStyle}>Fecha inicio</label>
              <input type="date" value={fechaInicio} onChange={e => setFechaInicio(e.target.value)} style={inputStyle} />
            </div>
            <div style={{ flex: 1 }}>
              <label style={labelStyle}>Fecha fin</label>
              <input type="date" value={fechaFin} onChange={e => setFechaFin(e.target.value)} style={inputStyle} />
            </div>
          </div>

          <button type="submit" disabled={loading} style={{
            marginTop: 4, padding: '10px',
            background: loading ? 'var(--btn-bg)' : 'var(--accent)',
            border: 'none', borderRadius: 8,
            color: loading ? 'var(--text-muted)' : '#fff',
            fontSize: '0.88rem', fontWeight: 600, cursor: loading ? 'not-allowed' : 'pointer',
          }}>
            {loading ? 'Guardando...' : existing ? 'Guardar cambios' : 'Crear serie'}
          </button>
        </form>
      </div>
    </div>
  )
}

// ── Fila de sermón (draggable) ────────────────────────────────────────────────
function SermonRow({ sermon, isActive, seriesLinks, allSeries, currentSermonId, onLoad, onDelete, confirmId, deletingId, onAssignSeries, onRemoveFromSeries, locked }) {
  const [showSeriesMenu, setShowSeriesMenu] = useState(false)
  const needsConfirm = confirmId === sermon.id
  const isDeleting   = deletingId === sermon.id

  // Series a las que pertenece este sermón
  const mySeriesIds = seriesLinks.filter(l => l.sermon_id === sermon.id).map(l => l.series_id)

  return (
    <div
      draggable
      onDragStart={e => { e.dataTransfer.setData('sermonId', sermon.id) }}
      style={{
        display: 'flex', alignItems: 'center', gap: 12,
        padding: '10px 18px',
        borderBottom: '1px solid var(--border-subtle)',
        background: isActive ? 'var(--verse-active-bg)' : 'transparent',
        transition: 'background 0.12s',
        cursor: 'grab',
        position: 'relative',
      }}
      onClick={() => onLoad(sermon.id)}
      onMouseEnter={e => { if (!isActive) e.currentTarget.style.background = 'var(--bg-hover)' }}
      onMouseLeave={e => { if (!isActive) e.currentTarget.style.background = isActive ? 'var(--verse-active-bg)' : 'transparent' }}
    >
      {/* Dot de color de series */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 2, flexShrink: 0 }}>
        {mySeriesIds.length > 0
          ? mySeriesIds.map(sid => {
              const s = allSeries.find(s => s.id === sid)
              return s ? <span key={sid} style={{ width: 8, height: 8, borderRadius: '50%', background: s.color, flexShrink: 0 }} /> : null
            })
          : <span style={{ width: 8, height: 8, borderRadius: '50%', background: 'var(--btn-border)', flexShrink: 0 }} />
        }
      </div>

      {/* Icono */}
      <div style={{
        flexShrink: 0, width: 30, height: 30, borderRadius: 7,
        background: isActive ? 'var(--accent)' : 'var(--btn-bg)',
        border: `1px solid ${isActive ? 'var(--accent)' : 'var(--btn-border)'}`,
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        color: isActive ? '#fff' : 'var(--text-muted)',
      }}>
        <IconFile />
      </div>

      {/* Título + fecha + series badges */}
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{
          fontSize: '0.84rem', fontWeight: isActive ? 600 : 400,
          color: isActive ? 'var(--verse-active-text)' : 'var(--text)',
          overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
        }}>
          {sermon.title || 'Sin título'}
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 4, marginTop: 2, flexWrap: 'wrap' }}>
          <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>
            Editado {formatDate(sermon.updated_at)}
          </span>
          {sermon.created_at && (
            <span style={{ fontSize: '0.65rem', color: 'var(--text-faint)' }}>
              · Creado {formatDate(sermon.created_at)}
            </span>
          )}
          {mySeriesIds.map(sid => {
            const s = allSeries.find(s => s.id === sid)
            return s ? (
              <span key={sid} style={{
                fontSize: '0.62rem', padding: '1px 6px', borderRadius: 10,
                background: s.color + '22', border: `1px solid ${s.color}55`,
                color: s.color, fontWeight: 600,
              }}>{s.nombre}</span>
            ) : null
          })}
        </div>
      </div>

      {/* Botón asignar serie */}
      <div style={{ position: 'relative', flexShrink: 0 }} onClick={e => e.stopPropagation()}>
        <button
          onClick={() => setShowSeriesMenu(v => !v)}
          title="Asignar a serie"
          style={{
            padding: '4px 7px', background: 'var(--btn-bg)',
            border: '1px solid var(--btn-border)', borderRadius: 5,
            color: 'var(--text-muted)', cursor: 'pointer', fontSize: '0.7rem',
            display: 'flex', alignItems: 'center', gap: 3,
          }}
        >
          <IconSeries /> Serie
        </button>
        {showSeriesMenu && allSeries.length > 0 && (
          <div style={{
            position: 'absolute', right: 0, top: '110%', zIndex: 100,
            background: 'var(--bg-panel)', border: '1px solid var(--border)',
            borderRadius: 8, padding: '6px', minWidth: 180,
            boxShadow: '0 8px 24px rgba(0,0,0,0.4)',
          }}>
            {allSeries.map(s => {
              const assigned = mySeriesIds.includes(s.id)
              return (
                <button key={s.id}
                  onClick={() => {
                    assigned ? onRemoveFromSeries(sermon.id, s.id) : onAssignSeries(sermon.id, s.id)
                    setShowSeriesMenu(false)
                  }}
                  style={{
                    display: 'flex', alignItems: 'center', gap: 8, width: '100%',
                    padding: '6px 8px', background: assigned ? s.color + '22' : 'transparent',
                    border: 'none', borderRadius: 5, cursor: 'pointer',
                    color: 'var(--text)', fontSize: '0.78rem', textAlign: 'left',
                  }}
                >
                  <span style={{ width: 10, height: 10, borderRadius: '50%', background: s.color, flexShrink: 0 }} />
                  {s.nombre}
                  {assigned && <span style={{ marginLeft: 'auto', color: s.color, fontSize: '0.7rem' }}>✓</span>}
                </button>
              )
            })}
          </div>
        )}
      </div>

      {/* Botón eliminar — deshabilitado cuando está bloqueado */}
      <button
        onClick={(e) => { e.stopPropagation(); if (!locked) onDelete(sermon.id) }}
        disabled={isDeleting || locked}
        title={locked ? 'Desbloqueá el candado para eliminar' : needsConfirm ? 'Confirmar eliminación' : 'Eliminar sermón'}
        style={{
          flexShrink: 0, display: 'flex', alignItems: 'center', gap: 4,
          padding: '5px 8px',
          background: needsConfirm && !locked ? 'rgba(239,68,68,0.15)' : 'transparent',
          border: `1px solid ${needsConfirm && !locked ? 'rgba(239,68,68,0.4)' : 'transparent'}`,
          borderRadius: 6,
          color: locked ? 'var(--btn-border)' : needsConfirm ? 'var(--danger-soft)' : 'var(--text-muted)',
          cursor: locked ? 'not-allowed' : 'pointer',
          fontSize: '0.72rem', transition: 'all 0.15s',
          opacity: isDeleting ? 0.4 : locked ? 0.4 : 1,
        }}
      >
        <IconTrash />
        {needsConfirm && !locked && <span>Confirmar</span>}
      </button>
    </div>
  )
}

// ── Componente principal ──────────────────────────────────────────────────────
export default function SermonList({ userId, currentSermonId, onLoad, onNew, onClose, onDelete }) {
  const dialogRef = useDialog({ onClose, label: 'Mis sermones' })
  const [view, setView]               = useState('sermons') // 'sermons' | 'series'
  const [sermons, setSermons]         = useState([])
  const [series, setSeries]           = useState([])
  const [seriesLinks, setSeriesLinks] = useState([])
  const [loading, setLoading]         = useState(true)
  const [deletingId, setDeletingId]   = useState(null)
  const [confirmId, setConfirmId]     = useState(null)
  const [showSeriesForm, setShowSeriesForm] = useState(false)
  const [editingSeries, setEditingSeries]   = useState(null)
  const [expandedSeries, setExpandedSeries] = useState({})
  const [confirmSeriesId, setConfirmSeriesId] = useState(null)
  const [search, setSearch] = useState('')
  const [locked, setLocked] = useState(true)  // bloqueado por defecto — protege eliminaciones accidentales

  // Drag & drop state
  const [dragOverSeriesId, setDragOverSeriesId] = useState(null)

  // ── Respaldo masivo: descarga todos los sermones en un solo .zip ──────────
  const [exportingAll, setExportingAll] = useState(false)
  const [exportProgress, setExportProgress] = useState({ done: 0, total: 0 })

  async function handleExportAll() {
    if (exportingAll || sermons.length === 0) return
    setExportingAll(true)
    setExportProgress({ done: 0, total: sermons.length })

    try {
      const [{ default: JSZip }, { sermonJsonToDocxBlob, getTitle }] = await Promise.all([
        import('jszip'),
        import('../utils/exportWord'),
      ])
      const zip = new JSZip()
      const full = [] // para sermones_completo.json — el respaldo de verdad
      const usedNames = new Set() // evitar pisar archivos si dos sermones comparten título

      for (let i = 0; i < sermons.length; i++) {
        const meta = sermons[i]
        try {
          const sermon = await loadSermon(meta.id)
          full.push(sermon)

          if (sermon.content) {
            let name = getTitle(sermon.content) || `sermon-${sermon.id}`
            if (usedNames.has(name)) name = `${name}-${sermon.id.slice(0, 6)}`
            usedNames.add(name)
            const blob = await sermonJsonToDocxBlob(sermon.content)
            zip.file(`${name}.docx`, blob)
          }
        } catch (err) {
          console.warn(`[handleExportAll] No se pudo exportar "${meta.title}":`, err.message)
          // Se sigue con el resto — un sermón que falle no debe tirar abajo todo el respaldo.
        }
        setExportProgress({ done: i + 1, total: sermons.length })
      }

      zip.file('sermones_completo.json', JSON.stringify(full, null, 2))

      const zipBlob = await zip.generateAsync({ type: 'blob' })
      const fecha = new Date().toISOString().split('T')[0]
      saveAs(zipBlob, `pulpito-digital-respaldo-${fecha}.zip`)
    } finally {
      setExportingAll(false)
    }
  }

  // Sermones filtrados por búsqueda
  const filteredSermons = search.trim()
    ? sermons.filter(s => (s.title || '').toLowerCase().includes(search.toLowerCase()))
    : sermons

  // ── Búsqueda en el contenido ("¿ya prediqué sobre esto?") ─────────────────
  // El filtro de arriba (filteredSermons) es instantáneo pero solo mira el
  // título, sobre lo que ya está cargado en memoria. Esto busca DENTRO del
  // cuerpo de todos los sermones vía Postgres — necesita red, así que va
  // con debounce para no pegarle a Supabase en cada tecla.
  const [contentMatches, setContentMatches]     = useState([])
  const [contentSearching, setContentSearching] = useState(false)
  const contentSearchTimer = useRef(null)

  useEffect(() => {
    clearTimeout(contentSearchTimer.current)
    const q = search.trim()
    if (q.length < 2) { setContentMatches([]); setContentSearching(false); return }
    setContentSearching(true)
    contentSearchTimer.current = setTimeout(() => {
      searchSermons(userId, q)
        .then(setContentMatches)
        .catch(() => setContentMatches([]))
        .finally(() => setContentSearching(false))
    }, 400)
    return () => clearTimeout(contentSearchTimer.current)
  }, [search, userId])

  // No repetir en "coincide en el contenido" un sermón que ya aparece
  // arriba por título — mismo sermón, no hace falta mostrarlo dos veces.
  const titleMatchedIds = new Set(filteredSermons.map(s => s.id))
  const contentOnlyMatches = contentMatches.filter(m => !titleMatchedIds.has(m.id))

  const fetchAll = useCallback(async () => {
    try {
      setLoading(true)
      const [s, sr, links] = await Promise.all([
        listSermons(userId),
        fetchSeries(userId),
        fetchSermonSeriesLinks(userId),
      ])
      setSermons(s)
      setSeries(sr)
      setSeriesLinks(links)
    } catch (err) {
      console.error(err)
    } finally {
      setLoading(false)
    }
  }, [userId])

  useEffect(() => { fetchAll() }, [fetchAll])

  async function handleDelete(id) {
    if (confirmId !== id) { setConfirmId(id); return }
    setDeletingId(id); setConfirmId(null)
    try {
      await deleteSermon(id)
      setSermons(prev => prev.filter(s => s.id !== id))
      setSeriesLinks(prev => prev.filter(l => l.sermon_id !== id))
      if (onDelete) onDelete(id)
    } catch (err) { console.error(err) }
    finally { setDeletingId(null) }
  }

  async function handleAssignSeries(sermonId, seriesId) {
    try {
      await addSermonToSeries(sermonId, seriesId)
      setSeriesLinks(prev => [...prev, { sermon_id: sermonId, series_id: seriesId, series: { user_id: userId } }])
    } catch (err) { console.error(err) }
  }

  async function handleRemoveFromSeries(sermonId, seriesId) {
    try {
      await removeSermonFromSeries(sermonId, seriesId)
      setSeriesLinks(prev => prev.filter(l => !(l.sermon_id === sermonId && l.series_id === seriesId)))
    } catch (err) { console.error(err) }
  }

  function handleSeriesSaved(saved) {
    setSeries(prev => {
      const exists = prev.find(s => s.id === saved.id)
      return exists ? prev.map(s => s.id === saved.id ? saved : s) : [saved, ...prev]
    })
    setShowSeriesForm(false)
    setEditingSeries(null)
  }

  async function handleDeleteSeries(id) {
    if (confirmSeriesId !== id) { setConfirmSeriesId(id); return }
    setConfirmSeriesId(null)
    try {
      await deleteSeries(id)
      setSeries(prev => prev.filter(s => s.id !== id))
      setSeriesLinks(prev => prev.filter(l => l.series_id !== id))
    } catch (err) { console.error(err) }
  }

  // Drag & drop handlers
  function handleDragOver(e, seriesId) {
    e.preventDefault()
    setDragOverSeriesId(seriesId)
  }
  function handleDragLeave() { setDragOverSeriesId(null) }
  async function handleDrop(e, seriesId) {
    e.preventDefault()
    setDragOverSeriesId(null)
    const sermonId = e.dataTransfer.getData('sermonId')
    if (!sermonId) return
    const alreadyAssigned = seriesLinks.some(l => l.sermon_id === sermonId && l.series_id === seriesId)
    if (!alreadyAssigned) await handleAssignSeries(sermonId, seriesId)
  }

  // Sermones sin serie
  const sermonsWithoutSeries = filteredSermons.filter(s =>
    !seriesLinks.some(l => l.sermon_id === s.id)
  )

  return (
    <div style={{
      position: 'fixed', inset: 0, zIndex: 10000,
      background: 'rgba(0,0,0,0.65)',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      padding: '20px', backdropFilter: 'blur(4px)',
    }} onClick={onClose}>
      <div ref={dialogRef} style={{
        background: 'var(--bg-panel)', border: '1px solid var(--border)',
        borderRadius: 14, width: '100%', maxWidth: 620,
        maxHeight: '85vh', display: 'flex', flexDirection: 'column',
        boxShadow: '0 24px 64px rgba(0,0,0,0.5)', overflow: 'hidden',
      }} onClick={e => e.stopPropagation()}>

        {/* Header */}
        <div style={{
          padding: '12px 18px', borderBottom: '1px solid var(--border)',
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          flexShrink: 0, background: 'var(--bg-main)',
        }}>
          {/* Tabs */}
          <div style={{ display: 'flex', gap: 4 }}>
            {[
              { key: 'sermons', label: 'Sermones' },
              { key: 'series',  label: 'Series'   },
            ].map(t => (
              <button key={t.key} onClick={() => setView(t.key)} style={{
                padding: '5px 12px', borderRadius: 6, fontSize: '0.8rem', fontWeight: 600,
                cursor: 'pointer', transition: 'all 0.15s',
                background: view === t.key ? 'var(--accent)' : 'var(--btn-bg)',
                border: `1px solid ${view === t.key ? 'var(--accent)' : 'var(--btn-border)'}`,
                color: view === t.key ? '#fff' : 'var(--text-muted)',
              }}>{t.label}</button>
            ))}
          </div>

          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            {view === 'sermons' && (
              <button onClick={onNew} style={{
                display: 'flex', alignItems: 'center', gap: 6, padding: '6px 12px',
                background: 'var(--accent)', border: 'none', borderRadius: 7,
                color: '#fff', fontSize: '0.78rem', fontWeight: 600, cursor: 'pointer',
              }}>
                <IconPlus /> Nuevo sermón
              </button>
            )}
            {view === 'series' && (
              <button onClick={() => { setEditingSeries(null); setShowSeriesForm(true) }} style={{
                display: 'flex', alignItems: 'center', gap: 6, padding: '6px 12px',
                background: 'var(--accent)', border: 'none', borderRadius: 7,
                color: '#fff', fontSize: '0.78rem', fontWeight: 600, cursor: 'pointer',
              }}>
                <IconPlus /> Nueva serie
              </button>
            )}
            {/* Candado de protección contra eliminación accidental */}
            <button aria-label={locked ?   'Bloqueado: click para habilitar eliminaciones':'Desbloqueado: click para bloquear eliminaciones'}
              onClick={() => { setLocked(v => !v); if (!locked) setConfirmId(null) }}
              title={locked ?   'Bloqueado: click para habilitar eliminaciones':'Desbloqueado: click para bloquear eliminaciones'}
              style={{
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                width: 30, height: 30, borderRadius: 6, cursor: 'pointer',
                background: locked ? 'transparent' : 'rgba(239,68,68,0.12)',
                border: `1px solid ${locked ? 'var(--btn-border)' : 'rgba(239,68,68,0.35)'}`,
                color: locked ? 'var(--text-muted)' : 'var(--danger-soft)',
                transition: 'all 0.2s',
              }}
            >
              {locked ? <IconLockClosed /> : <IconLockOpen />}
            </button>
            <button aria-label="Cerrar" onClick={onClose} style={{
              background: 'none', border: 'none', color: 'var(--text-muted)',
              cursor: 'pointer', display: 'flex', alignItems: 'center', padding: 4, borderRadius: 5,
            }}>
              <IconX />
            </button>
          </div>
        </div>

        {/* Buscador — solo en vista sermones */}
        {view === 'sermons' && (
          <div style={{
            padding: '8px 18px',
            borderBottom: '1px solid var(--border)',
            background: 'var(--bg-main)',
            flexShrink: 0,
          }}>
            <input
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Buscar sermón..."
              style={{
                width: '100%', padding: '7px 11px',
                background: 'var(--bg-panel)',
                border: '1px solid var(--btn-border)',
                borderRadius: 7, color: 'var(--text)',
                fontSize: '0.82rem', outline: 'none',
                boxSizing: 'border-box',
              }}
            />
          </div>
        )}

        {/* Contenido */}
        <div style={{ flex: 1, overflowY: 'auto' }}>
          {loading && (
            <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.82rem' }}>
              Cargando...
            </div>
          )}

          {/* ── Vista Sermones ── */}
          {!loading && view === 'sermons' && (
            <>
              {sermons.length === 0 && (
                <div style={{ padding: '3rem 2rem', textAlign: 'center' }}>
                  <div style={{ color: 'var(--text-muted)', fontSize: '0.85rem', marginBottom: 8 }}>
                    Todavía no tenés sermones guardados.
                  </div>
                </div>
              )}
              {sermons.length > 0 && filteredSermons.length === 0 && (
                <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.82rem' }}>
                  No se encontraron sermones con "{search}"
                </div>
              )}
              {filteredSermons.map(s => (
                <SermonRow key={s.id} sermon={s}
                  isActive={s.id === currentSermonId}
                  seriesLinks={seriesLinks} allSeries={series}
                  currentSermonId={currentSermonId}
                  onLoad={onLoad} onDelete={handleDelete}
                  confirmId={confirmId} deletingId={deletingId}
                  onAssignSeries={handleAssignSeries}
                  onRemoveFromSeries={handleRemoveFromSeries}
                  locked={locked}
                />
              ))}

              {/* ── Coincide en el contenido, no en el título ──────────────
                  "¿Ya prediqué sobre esto?" — busca dentro del cuerpo de
                  todos los sermones, no solo el título. */}
              {search.trim().length >= 2 && (contentSearching || contentOnlyMatches.length > 0) && (
                <div style={{ borderTop: '1px dashed var(--border)', marginTop: 6, paddingTop: 6 }}>
                  <div style={{
                    padding: '2px 18px 6px', fontSize: '0.68rem', fontWeight: 700,
                    color: 'var(--text-faint)', textTransform: 'uppercase', letterSpacing: '0.04em',
                  }}>
                    Coincide en el contenido
                  </div>
                  {contentSearching ? (
                    <div style={{ padding: '0 18px 10px', fontSize: '0.76rem', color: 'var(--text-muted)', fontStyle: 'italic' }}>
                      Buscando…
                    </div>
                  ) : (
                    contentOnlyMatches.map(m => (
                      <button
                        key={m.id}
                        onClick={() => onLoad(m.id)}
                        style={{
                          display: 'block', width: '100%', textAlign: 'left',
                          padding: '7px 18px', background: 'none', border: 'none',
                          borderBottom: '1px solid var(--border)', cursor: 'pointer',
                        }}
                      >
                        <div style={{ fontSize: '0.82rem', fontWeight: 600, color: 'var(--text)', marginBottom: 2 }}>
                          {m.title || 'Sin título'}
                        </div>
                        <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)', lineHeight: 1.4 }}>
                          {m.excerpt}
                        </div>
                      </button>
                    ))
                  )}
                </div>
              )}
            </>
          )}

          {/* ── Vista Series ── */}
          {!loading && view === 'series' && (
            <>
              {series.length === 0 && (
                <div style={{ padding: '3rem 2rem', textAlign: 'center' }}>
                  <div style={{ color: 'var(--text-muted)', fontSize: '0.85rem', marginBottom: 8 }}>
                    No tenés series creadas todavía.
                  </div>
                  <div style={{ color: 'var(--text-faint)', fontSize: '0.78rem' }}>
                    Creá una serie para organizar tus sermones.
                  </div>
                </div>
              )}

              {series.map(s => {
                const sermonsInSeries = seriesLinks
                  .filter(l => l.series_id === s.id)
                  .map(l => sermons.find(sr => sr.id === l.sermon_id))
                  .filter(Boolean)
                const isExpanded = expandedSeries[s.id] !== false // abierto por defecto
                const isDragOver = dragOverSeriesId === s.id

                return (
                  <div key={s.id}
                    onDragOver={e => handleDragOver(e, s.id)}
                    onDragLeave={handleDragLeave}
                    onDrop={e => handleDrop(e, s.id)}
                    style={{
                      borderBottom: '1px solid var(--border-subtle)',
                      background: isDragOver ? s.color + '15' : 'transparent',
                      border: isDragOver ? `1px dashed ${s.color}` : 'none',
                      borderRadius: isDragOver ? 6 : 0,
                      transition: 'background 0.15s',
                    }}
                  >
                    {/* Header de serie */}
                    <div style={{
                      display: 'flex', alignItems: 'center', gap: 10,
                      padding: '10px 18px', cursor: 'pointer',
                    }} onClick={() => setExpandedSeries(p => ({ ...p, [s.id]: !isExpanded }))}>
                      <span style={{ width: 12, height: 12, borderRadius: '50%', background: s.color, flexShrink: 0 }} />
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ fontSize: '0.85rem', fontWeight: 700, color: 'var(--text)' }}>
                          {s.nombre}
                        </div>
                        {s.descripcion && (
                          <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginTop: 1 }}>
                            {s.descripcion}
                          </div>
                        )}
                        {(s.fecha_inicio || s.fecha_fin) && (
                          <div style={{ fontSize: '0.68rem', color: 'var(--text-faint)', marginTop: 1 }}>
                            {s.fecha_inicio && new Date(s.fecha_inicio).toLocaleDateString('es-AR', { day: 'numeric', month: 'short', year: 'numeric' })}
                            {s.fecha_inicio && s.fecha_fin && ' → '}
                            {s.fecha_fin && new Date(s.fecha_fin).toLocaleDateString('es-AR', { day: 'numeric', month: 'short', year: 'numeric' })}
                          </div>
                        )}
                      </div>
                      <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)', marginRight: 4 }}>
                        {sermonsInSeries.length} sermón{sermonsInSeries.length !== 1 ? 'es' : ''}
                      </span>
                      {/* Editar */}
                      <button aria-label="Editar" onClick={e => { e.stopPropagation(); setEditingSeries(s); setShowSeriesForm(true) }}
                        style={{ padding: '4px 6px', background: 'var(--btn-bg)', border: '1px solid var(--btn-border)',
                          borderRadius: 5, color: 'var(--text-muted)', cursor: 'pointer' }}>
                        <IconEdit2 />
                      </button>
                      {/* Eliminar serie */}
                      <button onClick={e => { e.stopPropagation(); handleDeleteSeries(s.id) }}
                        style={{
                          padding: '4px 7px', borderRadius: 5, cursor: 'pointer', fontSize: '0.7rem',
                          background: confirmSeriesId === s.id ? 'rgba(239,68,68,0.15)' : 'var(--btn-bg)',
                          border: `1px solid ${confirmSeriesId === s.id ? 'rgba(239,68,68,0.4)' : 'var(--btn-border)'}`,
                          color: confirmSeriesId === s.id ? 'var(--danger-soft)' : 'var(--text-muted)',
                          display: 'flex', alignItems: 'center', gap: 3,
                        }}>
                        <IconTrash />
                        {confirmSeriesId === s.id && <span>Confirmar</span>}
                      </button>
                      <IconChevron open={isExpanded} />
                    </div>

                    {/* Sermones de la serie */}
                    {isExpanded && (
                      <div style={{ paddingLeft: 18 }}>
                        {sermonsInSeries.length === 0 && (
                          <div style={{ padding: '8px 18px 12px', fontSize: '0.75rem', color: 'var(--text-faint)', fontStyle: 'italic' }}>
                            Arrastrá sermones aquí para agregarlos a esta serie.
                          </div>
                        )}
                        {sermonsInSeries.map(sr => (
                          <div key={sr.id} style={{
                            display: 'flex', alignItems: 'center', gap: 10,
                            padding: '8px 18px 8px 0',
                            borderTop: '1px solid var(--border-subtle)',
                            cursor: 'pointer',
                          }} onClick={() => onLoad(sr.id)}
                            onMouseEnter={e => e.currentTarget.style.background = 'var(--bg-hover)'}
                            onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
                          >
                            <span style={{ width: 6, height: 6, borderRadius: '50%', background: s.color, flexShrink: 0, marginLeft: 6 }} />
                            <div style={{ flex: 1, minWidth: 0 }}>
                              <div style={{ fontSize: '0.82rem', color: 'var(--text)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                {sr.title || 'Sin título'}
                              </div>
                              <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>
                                Editado {formatDate(sr.updated_at)}
                              </div>
                            </div>
                            <button onClick={e => { e.stopPropagation(); handleRemoveFromSeries(sr.id, s.id) }}
                              title="Quitar de esta serie"
                              style={{ padding: '3px 6px', background: 'none', border: '1px solid var(--btn-border)',
                                borderRadius: 4, color: 'var(--text-muted)', cursor: 'pointer', fontSize: '0.68rem', flexShrink: 0 }}>
                              Quitar
                            </button>
                          </div>
                        ))}

                        {/* Drop hint */}
                        {isDragOver && (
                          <div style={{ padding: '10px 18px', fontSize: '0.75rem', color: s.color, fontWeight: 600 }}>
                            + Soltar para agregar a "{s.nombre}"
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )
              })}

              {/* Sermones sin serie */}
              {sermonsWithoutSeries.length > 0 && (
                <div style={{ borderTop: '1px solid var(--border)' }}>
                  <div style={{ padding: '10px 18px 6px', fontSize: '0.72rem', color: 'var(--text-muted)', fontWeight: 600, letterSpacing: '0.05em' }}>
                    SIN SERIE ({sermonsWithoutSeries.length})
                  </div>
                  {sermonsWithoutSeries.map(sr => (
                    <SermonRow key={sr.id} sermon={sr}
                      isActive={sr.id === currentSermonId}
                      seriesLinks={seriesLinks} allSeries={series}
                      currentSermonId={currentSermonId}
                      onLoad={onLoad} onDelete={handleDelete}
                      confirmId={confirmId} deletingId={deletingId}
                      onAssignSeries={handleAssignSeries}
                      onRemoveFromSeries={handleRemoveFromSeries}
                      locked={locked}
                    />
                  ))}
                </div>
              )}
            </>
          )}
        </div>

        {/* Footer */}
        <div style={{
          padding: '10px 18px', borderTop: '1px solid var(--border)',
          fontSize: '0.72rem', color: 'var(--text-muted)',
          background: 'var(--bg-main)', flexShrink: 0,
          display: 'flex', justifyContent: 'space-between',
        }}>
          <span>{sermons.length} sermón{sermons.length !== 1 ? 'es' : ''} · {series.length} serie{series.length !== 1 ? 's' : ''}</span>
          <span>Los cambios se guardan automáticamente</span>
        </div>

        {/* Respaldo masivo — todo lo administrativo de sermones, en un solo lugar */}
        {sermons.length > 0 && (
          <div style={{ padding: '10px 18px', borderTop: '1px solid var(--border)', flexShrink: 0 }}>
            <button
              onClick={handleExportAll}
              disabled={exportingAll}
              style={{
                width: '100%', padding: '8px 10px', borderRadius: 7,
                fontSize: '0.78rem', fontWeight: 600,
                background: 'var(--btn-bg)', border: '1px solid var(--btn-border)',
                color: 'var(--text-muted)', cursor: exportingAll ? 'default' : 'pointer',
                opacity: exportingAll ? 0.7 : 1,
              }}
            >
              {exportingAll
                ? `Preparando respaldo… ${exportProgress.done}/${exportProgress.total}`
                : `⬇️ Descargar todos mis sermones (.zip)`}
            </button>
            <p style={{
              margin: '6px 0 0', fontSize: '0.66rem', color: 'var(--text-faint)',
              lineHeight: 1.4, fontStyle: 'italic',
            }}>
              💡 Tip: descargá esto de vez en cuando y guardalo en tu compu, Google Drive,
              o donde prefieras — es tu propia copia de seguridad, aparte de lo que ya
              está guardado en la nube.
            </p>
          </div>
        )}
      </div>

      {/* Modal crear/editar serie */}
      {showSeriesForm && (
        <SeriesFormModal
          userId={userId}
          existing={editingSeries}
          onSave={handleSeriesSaved}
          onClose={() => { setShowSeriesForm(false); setEditingSeries(null) }}
        />
      )}
    </div>
  )
}

const labelStyle = {
  display: 'block', fontSize: '0.75rem', fontWeight: 600,
  color: 'var(--text-muted)', marginBottom: 5, letterSpacing: '0.04em',
}
const inputStyle = {
  width: '100%', padding: '8px 11px',
  background: 'var(--bg-main)', border: '1px solid var(--border)',
  borderRadius: 7, color: 'var(--text)', fontSize: '0.86rem',
  outline: 'none', boxSizing: 'border-box',
}

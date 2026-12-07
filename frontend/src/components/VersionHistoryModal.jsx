import { useCallback, useEffect, useState } from 'react'
import { useDialog } from '../hooks/useDialog'
import { confirmDialog, notify } from '../lib/dialogs'
import { deleteSermonVersion, getSermonVersions } from '../lib/db'

const REASON = {
  auto: 'Automática',
  manual: 'Manual',
  'before-template': 'Antes de cargar plantilla',
  'before-restore': 'Antes de restaurar',
}
// Vista previa de solo lectura de un documento TipTap (sin montar un editor).
function Marks({ node }) {
  return (node.marks || []).reduce((el, m) => {
    if (m.type === 'bold') return <strong>{el}</strong>
    if (m.type === 'italic') return <em>{el}</em>
    if (m.type === 'underline') return <u>{el}</u>
    if (m.type === 'strike') return <s>{el}</s>
    return el
  }, node.text)
}
function Kids({ node }) {
  return (node.content || []).map((c, i) => <Node key={i} node={c} />)
}
function Node({ node }) {
  switch (node.type) {
    case 'text':
      return <Marks node={node} />
    case 'hardBreak':
      return <br />
    case 'heading': {
      const H = `h${Math.min(3, node.attrs?.level || 2)}`
      return (
        <H>
          <Kids node={node} />
        </H>
      )
    }
    case 'paragraph':
      return (
        <p>
          <Kids node={node} />
        </p>
      )
    case 'bulletList':
      return (
        <ul>
          <Kids node={node} />
        </ul>
      )
    case 'orderedList':
      return (
        <ol start={node.attrs?.start}>
          <Kids node={node} />
        </ol>
      )
    case 'listItem':
      return (
        <li>
          <Kids node={node} />
        </li>
      )
    case 'blockquote':
      return (
        <blockquote>
          <Kids node={node} />
        </blockquote>
      )
    case 'horizontalRule':
      return <hr />
    default:
      return node.content ? <Kids node={node} /> : null
  }
}
const DocPreview = ({ doc }) => <Kids node={doc} />

const fmt = (ts) => new Date(ts).toLocaleString('es-AR', { dateStyle: 'medium', timeStyle: 'short' })

export default function VersionHistoryModal({ sermonKey, onSaveNow, onRestore, onClose }) {
  const dialogRef = useDialog({ onClose, label: 'Historial de versiones' })
  const [versions, setVersions] = useState(null)
  const [selId, setSelId] = useState(null)

  const reload = useCallback(
    async (pickId) => {
      const list = await getSermonVersions(sermonKey)
      setVersions(list)
      setSelId((prev) => pickId ?? list.find((v) => v.id === prev)?.id ?? list[0]?.id ?? null)
    },
    [sermonKey],
  )
  useEffect(() => {
    reload()
  }, [reload])

  const selected = versions?.find((v) => v.id === selId) || null

  async function saveNow() {
    const id = await onSaveNow()
    if (id == null) return notify('No hay cambios desde la última versión guardada')
    await reload(id)
    notify('Versión guardada', { type: 'success' })
  }
  async function restore() {
    if (!selected) return
    const ok = await confirmDialog(
      'Se va a reemplazar el contenido actual por esta versión. Antes se guarda una copia del contenido actual en el historial.',
      { confirmLabel: 'Restaurar' },
    )
    if (ok) await onRestore(selected)
  }
  async function remove() {
    if (!selected) return
    if (!(await confirmDialog('¿Borrar esta versión del historial?', { confirmLabel: 'Borrar', danger: true }))) return
    await deleteSermonVersion(selected.id)
    await reload()
  }

  return (
    <div className="pd-modal-overlay" onClick={onClose}>
      <div className="pd-modal pd-modal--wide" ref={dialogRef} onClick={(e) => e.stopPropagation()}>
        <div className="pd-modal-head">
          <h2>Historial de versiones</h2>
          <button className="pd-btn pd-btn--sm" onClick={saveNow}>
            Guardar versión ahora
          </button>
          <button className="pd-modal-x" aria-label="Cerrar" onClick={onClose}>
            ✕
          </button>
        </div>

        {versions === null ? (
          <div role="status" aria-label="Cargando" style={{ padding: 16 }}>
            {[100, 80, 90].map((w, i) => (
              <div key={i} className="skeleton" style={{ height: 14, width: `${w}%`, marginBottom: 12 }} />
            ))}
          </div>
        ) : versions.length === 0 ? (
          <p className="pd-hist-empty">
            Todavía no hay versiones de este sermón. Se guardan solas cuando dejás de escribir (como máximo una cada 5
            minutos) y también antes de cargar una plantilla o restaurar. Quedan en este dispositivo.
          </p>
        ) : (
          <div className="pd-hist">
            <ul className="pd-hist-list" aria-label="Versiones">
              {versions.map((v) => (
                <li key={v.id}>
                  <button
                    className={`pd-ver${v.id === selId ? ' is-active' : ''}`}
                    aria-pressed={v.id === selId}
                    onClick={() => setSelId(v.id)}
                  >
                    <span className="pd-ver-date">{fmt(v.createdAt)}</span>
                    <span className="pd-ver-meta">
                      {REASON[v.reason] || v.reason} · {v.words} palabras
                    </span>
                  </button>
                </li>
              ))}
            </ul>
            <div className="pd-hist-preview">
              {selected && (
                <>
                  <div className="pd-hist-actions">
                    <strong>{selected.title || 'Sin título'}</strong>
                    <span style={{ flex: 1 }} />
                    <button className="pd-btn pd-btn--sm" onClick={remove}>
                      Borrar
                    </button>
                    <button className="pd-btn pd-btn--sm pd-btn--primary" onClick={restore}>
                      Restaurar esta versión
                    </button>
                  </div>
                  <div className="pd-hist-text" tabIndex={0} aria-label="Vista previa de la versión">
                    <DocPreview doc={selected.content} />
                  </div>
                </>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

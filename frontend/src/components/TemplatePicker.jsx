import { useDialog } from '../hooks/useDialog'
import { SERMON_TEMPLATES } from './sermonTemplates.js'

export default function TemplatePicker({ onPick, onClose }) {
  const dialogRef = useDialog({ onClose, label: 'Elegir plantilla de sermón' })
  return (
    <div className="pd-modal-overlay" onClick={onClose}>
      <div className="pd-modal" ref={dialogRef} onClick={(e) => e.stopPropagation()}>
        <div className="pd-modal-head">
          <h2>Plantillas de sermón</h2>
          <button className="pd-modal-x" aria-label="Cerrar" onClick={onClose}>
            ✕
          </button>
        </div>
        <div className="pd-tpl-grid">
          {SERMON_TEMPLATES.map((t) => (
            <button key={t.id} className="pd-tpl" onClick={() => onPick(t)}>
              <strong>{t.label}</strong>
              <span>{t.description}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}

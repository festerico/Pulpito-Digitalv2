import { apiFetch } from '../services/api'
import { useState, useEffect, useRef, useMemo, useCallback } from 'react'
import { createPortal } from 'react-dom'
import { Extension }   from '@tiptap/react'
import BulletList      from '@tiptap/extension-bullet-list'
import ListItem        from '@tiptap/extension-list-item'
import { VERSE_REF_REGEX, extractSlides } from './SermonUtils.js'
import { API_URL }     from '../config'
import { getReadMarks, setReadMarks, textFingerprint } from '../lib/readMarks.js'
import { IconNoColor, IconTemplate, IconNew, IconList, LIST_MARKER_OPTIONS } from './SermonIcons.jsx'

// ── Extensión Tab (desktop) ───────────────────────────────────────────────────
export function createTabExtension(onTabRef) {
  return Extension.create({
    name: 'tabVerseAutocomplete',
    addKeyboardShortcuts() {
      return { Tab: () => { onTabRef(this.editor); return true } }
    }
  })
}

// ── Extensión Enter (mobile) ──────────────────────────────────────────────────
export function createEnterExtension(onEnterRef) {
  return Extension.create({
    name: 'enterVerseAutocomplete',
    addKeyboardShortcuts() {
      return {
        Enter: () => {
          const { state } = this.editor
          const { from }  = state.selection
          const textBefore = state.doc.textBetween(Math.max(0, from - 80), from, '\n')
          const match = textBefore.match(VERSE_REF_REGEX)
          if (match) { onEnterRef(this.editor); return true }
          return false
        }
      }
    }
  })
}

// ── useToolbarDropdown / ToolbarDropdownPanel ─────────────────────────────────
// En tablet/mobile la toolbar tiene overflow-x:auto (para poder scrollearse
// horizontalmente) — y por CSS, eso hace que overflow-y también quede en
// auto, recortando cualquier panel `position:absolute` que cuelgue de un
// botón de la barra. La solución: renderizar el panel por portal directo al
// <body>, posicionado con `position:fixed` según getBoundingClientRect() del
// botón que lo abre — así queda totalmente afuera del árbol (y del recorte)
// de la toolbar.
export function useToolbarDropdown() {
  const [open, setOpen]     = useState(false)
  const triggerRef          = useRef(null)
  const panelRef             = useRef(null)
  const [coords, setCoords]  = useState(null)

  const toggle = () => {
    if (!open && triggerRef.current) {
      const r = triggerRef.current.getBoundingClientRect()
      setCoords({ top: r.bottom + 4, left: r.left })
    }
    setOpen(o => !o)
  }
  const close = () => setOpen(false)

  // Clampa el panel para que no se salga por el borde derecho de la
  // pantalla — el botón que lo abre puede estar en cualquier punto de una
  // toolbar scrolleada.
  useEffect(() => {
    if (!open || !panelRef.current) return
    const rect = panelRef.current.getBoundingClientRect()
    const overflowRight = rect.right - (window.innerWidth - 8)
    if (overflowRight > 0) {
      setCoords(c => c && ({ ...c, left: Math.max(8, c.left - overflowRight) }))
    }
  }, [open])

  useEffect(() => {
    if (!open) return
    const handleClick = (e) => {
      if (panelRef.current?.contains(e.target) || triggerRef.current?.contains(e.target)) return
      close()
    }
    // Si se scrollea la toolbar (u otra cosa) el botón se desalinea del
    // panel —ahora posicionado con fixed, afuera de ese scroll— así que
    // cerramos en vez de dejarlo flotando en el lugar equivocado.
    const handleScroll = () => close()
    document.addEventListener('mousedown', handleClick)
    window.addEventListener('scroll', handleScroll, true)
    window.addEventListener('resize', handleScroll)
    return () => {
      document.removeEventListener('mousedown', handleClick)
      window.removeEventListener('scroll', handleScroll, true)
      window.removeEventListener('resize', handleScroll)
    }
  }, [open])

  return { open, toggle, close, triggerRef, panelRef, coords }
}

export function ToolbarDropdownPanel({ coords, panelRef, children, style }) {
  if (!coords) return null
  return createPortal(
    <div ref={panelRef} style={{
      position: 'fixed', top: coords.top, left: coords.left,
      zIndex: 'var(--z-panel)',
      background: 'var(--bg-panel)',
      border: '1px solid var(--border)',
      borderRadius: 7, boxShadow: '0 4px 16px rgba(0,0,0,0.3)',
      padding: 4,
      ...style,
    }}>
      {children}
    </div>,
    document.body
  )
}

// ── AlignDropdown ─────────────────────────────────────────────────────────────
import { ALIGN_OPTIONS } from './SermonIcons.jsx'

export function AlignDropdown({ editor }) {
  const { open, toggle, close, triggerRef, panelRef, coords } = useToolbarDropdown()
  const current = ALIGN_OPTIONS.find(a => editor?.isActive({ textAlign: a.value })) || ALIGN_OPTIONS[0]
  const Icon    = current.icon

  return (
    <>
      <button ref={triggerRef} className="tb-btn" onClick={toggle} title="Alineación" style={{ gap: 2 }}>
        <Icon />
        <span style={{ fontSize: 9, opacity: 0.6 }}>▾</span>
      </button>
      {open && (
        <ToolbarDropdownPanel coords={coords} panelRef={panelRef} style={{ minWidth: 120 }}>
          {ALIGN_OPTIONS.map(a => {
            const isActive = editor?.isActive({ textAlign: a.value })
            const AlignIcon = a.icon
            return (
              <button
                key={a.value}
                onClick={() => { editor.chain().focus().setTextAlign(a.value).run(); close() }}
                style={{
                  display: 'flex', alignItems: 'center', gap: 8, padding: '6px 10px',
                  borderRadius: 5, border: 'none',
                  cursor: 'pointer', fontSize: '0.75rem', fontWeight: isActive ? 700 : 400,
                  background: isActive ? 'var(--accent)' : 'none',
                  color: isActive ? '#fff' : 'var(--text)',
                  textAlign: 'left', width: '100%',
                }}
              >
                <AlignIcon />{a.label}
              </button>
            )
          })}
        </ToolbarDropdownPanel>
      )}
    </>
  )
}

// ── ColorDropdown ─────────────────────────────────────────────────────────────
// Paleta curada para prédica (énfasis, referencia, aplicación, pregunta) en vez
// del selector de color nativo del navegador. "Más colores" al pie como
// alternativa, para no perder flexibilidad.
export const TEXT_COLOR_PRESETS = [
  { label: 'Énfasis',    value: '#e63946' },
  { label: 'Referencia', value: '#3b82f6' },
  { label: 'Aplicación', value: '#22c55e' },
  { label: 'Pregunta',   value: '#f59e0b' },
  { label: 'Cita',       value: '#8b5cf6' },
]

export function ColorDropdown({ editor }) {
  const { open, toggle, close, triggerRef, panelRef, coords } = useToolbarDropdown()
  const activeColor = editor?.getAttributes('textStyle').color

  return (
    <>
      <button ref={triggerRef} className="tb-btn" onClick={toggle} title="Color de texto" style={{ gap: 4 }}>
        <span style={{
          width: 12, height: 12, borderRadius: '50%',
          background: activeColor || 'transparent',
          border: activeColor ? '1px solid rgba(0,0,0,0.2)' : '1.5px solid currentColor',
          display: 'inline-block',
        }} />
        <span style={{ fontSize: 9, opacity: 0.6 }}>▾</span>
      </button>
      {open && (
        <ToolbarDropdownPanel coords={coords} panelRef={panelRef} style={{ padding: 8, minWidth: 168 }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 7 }}>
            {TEXT_COLOR_PRESETS.map(c => (
              <button aria-label={c.label}
                key={c.value}
                onClick={() => { editor.chain().focus().setColor(c.value).run(); close() }}
                title={c.label}
                style={{
                  width: 22, height: 22, borderRadius: '50%', padding: 0, cursor: 'pointer',
                  background: c.value,
                  border: activeColor === c.value ? '2px solid var(--text)' : '1px solid rgba(0,0,0,0.15)',
                }}
              />
            ))}
            <label title="Más colores" style={{
              width: 22, height: 22, borderRadius: '50%', cursor: 'pointer',
              border: '1.5px dashed var(--line-strong)', position: 'relative',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
            }}>
              <span style={{ fontSize: 11, color: 'var(--text-faint)' }}>+</span>
              <input type="color" defaultValue={activeColor || '#e63946'}
                onChange={e => editor.chain().focus().setColor(e.target.value).run()}
                style={{ width: 0, height: 0, opacity: 0, position: 'absolute' }} />
            </label>
          </div>
          <button
            onClick={() => { editor.chain().focus().unsetColor().run(); close() }}
            style={{
              display: 'flex', alignItems: 'center', gap: 6, width: '100%',
              marginTop: 7, paddingTop: 7, borderTop: '1px solid var(--border)',
              background: 'none', border: 'none', borderRadius: 0, borderTopStyle: 'solid',
              color: 'var(--text-muted)', fontSize: '0.72rem', cursor: 'pointer', textAlign: 'left',
            }}
          >
            <IconNoColor /> Quitar color
          </button>
        </ToolbarDropdownPanel>
      )}
    </>
  )
}

// ── SermonActionsDropdown ─────────────────────────────────────────────────────
// Agrupa "Plantilla" y "Nuevo sermón" — acciones de baja frecuencia que no
// necesitan ocupar un lugar fijo en la barra principal junto al formato de
// texto, que se usa todo el tiempo.
export function SermonActionsDropdown({ onLoadTemplate, onNew, onHistory, onExportMarkdown }) {
  const { open, toggle, close, triggerRef, panelRef, coords } = useToolbarDropdown()

  const itemStyle = {
    display: 'flex', alignItems: 'center', gap: 8, width: '100%',
    padding: '7px 10px', borderRadius: 5, border: 'none', background: 'none',
    color: 'var(--text)', fontSize: '0.78rem', cursor: 'pointer', textAlign: 'left',
  }

  return (
    <>
      <button aria-label="Más acciones" ref={triggerRef} className="tb-btn" onClick={toggle} title="Más acciones">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
          <circle cx="5" cy="12" r="1.6" /><circle cx="12" cy="12" r="1.6" /><circle cx="19" cy="12" r="1.6" />
        </svg>
      </button>
      {open && (
        <ToolbarDropdownPanel coords={coords} panelRef={panelRef} style={{ minWidth: 190 }}>
          <button onClick={() => { onLoadTemplate(); close() }} style={itemStyle}
            onMouseEnter={e => e.currentTarget.style.background = 'var(--bg-hover)'}
            onMouseLeave={e => e.currentTarget.style.background = 'none'}>
            <IconTemplate /> Cargar plantilla
          </button>
          <button onClick={() => { onNew(); close() }} style={itemStyle}
            onMouseEnter={e => e.currentTarget.style.background = 'var(--bg-hover)'}
            onMouseLeave={e => e.currentTarget.style.background = 'none'}>
            <IconNew /> Nuevo sermón
          </button>
          <button onClick={() => { onHistory?.(); close() }} style={itemStyle}
            onMouseEnter={e => e.currentTarget.style.background = 'var(--bg-hover)'}
            onMouseLeave={e => e.currentTarget.style.background = 'none'}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 12a9 9 0 1 0 3-6.7L3 8" /><path d="M3 3v5h5" /><path d="M12 7v5l3 2" /></svg>
            Historial de versiones
          </button>
          <button onClick={() => { onExportMarkdown?.(); close() }} style={itemStyle}
            onMouseEnter={e => e.currentTarget.style.background = 'var(--bg-hover)'}
            onMouseLeave={e => e.currentTarget.style.background = 'none'}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 3v12" /><path d="m7 10 5 5 5-5" /><path d="M5 21h14" /></svg>
            Exportar Markdown
          </button>
        </ToolbarDropdownPanel>
      )}
    </>
  )
}

// ── Lista con viñeta personalizable ───────────────────────────────────────────
// TipTap no trae soporte nativo para viñetas custom (•, –, →, ◆) — a un <ul>
// de HTML solo se le puede pedir disc/circle/square por list-style-type. Se
// logra agregando un atributo "marker" al nodo bulletList, que se refleja
// como data-marker en el <ul> renderizado; el símbolo real (•, –, →, ◆) se
// dibuja por CSS con ::before (ver app.css, selectors ul[data-marker="..."]).
// El marker de la LISTA es el estilo por defecto de todos sus puntos (y lo que
// ya tenían guardado los sermones creados antes de existir el estilo por
// punto); el marker de cada ÍTEM (ver CustomListItem) lo pisa solo en ese punto.
export const CustomBulletList = BulletList.extend({
  addAttributes() {
    return {
      marker: {
        default: 'dot',
        parseHTML: el => el.getAttribute('data-marker') || 'dot',
        renderHTML: attrs => ({ 'data-marker': attrs.marker }),
      },
    }
  },
})

// Estilo de viñeta POR PUNTO + salida de la lista con doble Enter.
// - `marker` en el listItem (null = hereda el de la lista). Como los atributos
//   se conservan al dividir un ítem (keepOnSplit), el punto que se crea con
//   Enter hereda el estilo del anterior, como en Word.
// - `setListItemMarker` cambia SOLO el/los puntos donde está la selección (el
//   ítem más cercano de cada bloque de texto), sin tocar ítems padres ni el
//   resto de la lista. Se escribió a mano en vez de usar updateAttributes()
//   porque este último, según la versión de TipTap, también actualiza los
//   ítems ancestros en listas anidadas.
// - Enter sobre un punto vacío sale de la lista (o baja un nivel si está
//   anidado) en vez de seguir agregando puntos sin contenido.
export const CustomListItem = ListItem.extend({
  addAttributes() {
    return {
      marker: {
        default: null,
        parseHTML: el => el.getAttribute('data-marker') || null,
        renderHTML: attrs => (attrs.marker ? { 'data-marker': attrs.marker } : {}),
      },
    }
  },

  addCommands() {
    return {
      setListItemMarker: (marker) => ({ tr, state, dispatch }) => {
        const itemType = state.schema.nodes[this.name]
        const { from, to } = state.selection
        const itemPositions = new Set()
        state.doc.nodesBetween(from, to, (node, pos) => {
          if (!node.isTextblock) return true
          const $pos = state.doc.resolve(pos)
          for (let d = $pos.depth; d > 0; d--) {
            if ($pos.node(d).type === itemType) { itemPositions.add($pos.before(d)); break }
          }
          return false
        })
        if (!itemPositions.size) return false
        if (dispatch) {
          itemPositions.forEach(pos => {
            const node = tr.doc.nodeAt(pos)
            if (node) tr.setNodeMarkup(pos, undefined, { ...node.attrs, marker })
          })
        }
        return true
      },
    }
  },

  addKeyboardShortcuts() {
    const parentShortcuts = this.parent?.() || {}
    return {
      ...parentShortcuts,
      Enter: (args) => {
        const { $from, empty } = this.editor.state.selection
        if (empty && $from.parent.type.name === 'paragraph' && $from.parent.content.size === 0) {
          const item = $from.node(-1)
          if (item && item.type.name === this.name && item.childCount === 1) {
            return this.editor.commands.liftListItem(this.name)
          }
        }
        return parentShortcuts.Enter ? parentShortcuts.Enter(args) : false
      },
    }
  },
})

export function ListStyleDropdown({ editor }) {
  const { open, toggle, close, triggerRef, panelRef, coords } = useToolbarDropdown()

  const isList = editor?.isActive('bulletList')

  // Estilo del punto donde está el cursor: el del ítem si lo tiene; si no, el
  // de su lista; si no, el punto clásico.
  let currentMarker = 'dot'
  if (editor && isList) {
    const { $from } = editor.state.selection
    let itemMarker = null, listMarker = null
    for (let d = $from.depth; d > 0; d--) {
      const n = $from.node(d)
      if (itemMarker === null && n.type.name === 'listItem') itemMarker = n.attrs.marker || null
      if (n.type.name === 'bulletList') { listMarker = n.attrs.marker || null; break }
    }
    currentMarker = itemMarker || listMarker || 'dot'
  }

  // Cambia solo el/los puntos seleccionados — no la lista completa.
  function applyMarker(value) {
    const chain = editor.chain().focus()
    if (!editor.isActive('bulletList')) chain.toggleBulletList()
    chain.setListItemMarker(value).run()
    close()
  }

  return (
    <>
      <button aria-label="Lista" className={`tb-btn${isList ? ' active' : ''}`}
        onClick={() => editor.chain().focus().toggleBulletList().run()} title="Lista">
        <IconList />
      </button>
      <button ref={triggerRef} className="tb-btn" onClick={toggle} title="Estilo de viñeta"
        style={{ minWidth: 14, width: 14, padding: 0 }}>
        <span style={{ fontSize: 9, opacity: 0.6 }}>▾</span>
      </button>
      {open && (
        <ToolbarDropdownPanel coords={coords} panelRef={panelRef} style={{ minWidth: 130 }}>
          {LIST_MARKER_OPTIONS.map(o => {
            const isActive = isList && currentMarker === o.value
            return (
              <button
                key={o.value}
                onClick={() => applyMarker(o.value)}
                style={{
                  display: 'flex', alignItems: 'center', gap: 8, padding: '6px 10px',
                  borderRadius: 5, border: 'none',
                  cursor: 'pointer', fontSize: '0.75rem', fontWeight: isActive ? 700 : 400,
                  background: isActive ? 'var(--accent)' : 'none',
                  color: isActive ? '#fff' : 'var(--text)',
                  textAlign: 'left', width: '100%',
                }}
              >
                <span style={{ width: 14, textAlign: 'center' }}>{o.glyph}</span>{o.label}
              </button>
            )
          })}
        </ToolbarDropdownPanel>
      )}
    </>
  )
}

// ── OutlinePanel ──────────────────────────────────────────────────────────────

// Para cada heading, calcula el índice de su "padre": el heading más cercano
// hacia atrás con nivel menor. Dos headings son "hermanos" si tienen el mismo padre.
function computeParents(headings) {
  const parents = new Array(headings.length).fill(null)
  const stack = [] // pila de { level, idx }
  for (let i = 0; i < headings.length; i++) {
    while (stack.length && stack[stack.length - 1].level >= headings[i].level) stack.pop()
    parents[i] = stack.length ? stack[stack.length - 1].idx : null
    stack.push({ level: headings[i].level, idx: i })
  }
  return parents
}

export function OutlinePanel({ doc, editor, locked = false, onClose }) {
  const [hovered,   setHovered]   = useState(null)
  const [dragIdx,   setDragIdx]   = useState(null)   // índice que se está arrastrando
  const [dropIdx,   setDropIdx]   = useState(null)   // índice sobre el que se pasa
  const dragNodeRef = useRef(null)

  const headings = useMemo(() => {
    const result = []
    if (editor) {
      editor.state.doc.descendants((node, pos) => {
        if (node.type.name === 'heading') {
          result.push({ level: node.attrs?.level || 1, text: node.textContent, pos })
        }
      })
    }
    return result
  }, [doc, editor])

  // Padre de cada heading — define los grupos de "hermanos" que se pueden reordenar entre sí
  const parents = useMemo(() => computeParents(headings), [headings])

  function goToHeading(pos) {
    if (!editor) return
    editor.chain().focus().setTextSelection(pos + 1).scrollIntoView().run()
  }

  // Rango de UNA sección: heading + todo su contenido (incluidos sus subtítulos)
  // hasta el próximo heading de nivel ≤ al suyo, o el fin del documento.
  function sectionRange(state, i) {
    const h = headings[i]
    let endPos = state.doc.content.size
    for (let j = i + 1; j < headings.length; j++) {
      if (headings[j].level <= h.level) { endPos = headings[j].pos; break }
    }
    return { from: h.pos, to: endPos }
  }

  // ── Reordenar sección en el documento ─────────────────────────────────────
  // Solo se reordena entre HERMANOS (mismo padre): así los rangos de las
  // secciones nunca se solapan entre sí (un H1 ya incluye a sus H2/H3 dentro
  // de su propio rango) y no se duplica contenido al reconstruir el documento.
  function moveSection(fromIdx, toIdx) {
    if (locked) return // sermón bloqueado: no se permite ningún cambio
    if (!editor || fromIdx === toIdx) return
    if (parents[fromIdx] !== parents[toIdx]) return // distinto nivel/padre: no se permite

    const { state } = editor

    // Índices de todos los hermanos de fromIdx, en orden de documento
    const siblingIdxs = headings.map((_, i) => i).filter(i => parents[i] === parents[fromIdx])

    // Rangos de cada hermano — no se solapan, cubren exactamente el contenido del padre
    const ranges = siblingIdxs.map(i => sectionRange(state, i))

    // Extraer cada sección como array de nodos
    const sections = ranges.map(r => {
      const nodes = []
      state.doc.slice(r.from, r.to).content.forEach(n => nodes.push(n))
      return nodes
    })

    const fromPos = siblingIdxs.indexOf(fromIdx)
    const toPos   = siblingIdxs.indexOf(toIdx)

    // Reordenar: mover fromPos a toPos (insertar, no intercambiar)
    const reordered = [...sections]
    const [moved] = reordered.splice(fromPos, 1)
    reordered.splice(toPos, 0, moved)

    // Aplicar en una sola transacción sobre el bloque completo de hermanos
    const newNodes = reordered.flat()
    const tr = state.tr
    tr.replaceWith(ranges[0].from, ranges[ranges.length - 1].to, newNodes)
    editor.view.dispatch(tr)
  }

  // ── Drag handlers ──────────────────────────────────────────────────────────
  // Bloqueados a propósito en varias capas (draggable=false, guards acá, y
  // moveSection no-op) para que un sermón en modo lectura no pueda cambiar
  // de ninguna forma, ni siquiera por un gesto de arrastre accidental.
  function onDragStart(e, i) {
    if (locked) { e.preventDefault(); return }
    setDragIdx(i)
    dragNodeRef.current = i
    e.dataTransfer.effectAllowed = 'move'
    e.dataTransfer.setData('text/plain', String(i))
  }
  function onDragOver(e, i) {
    if (locked) return
    e.preventDefault()
    // Solo mostrar el target como válido si es hermano del que se arrastra
    const from = dragNodeRef.current
    const valid = from !== null && parents[from] === parents[i]
    e.dataTransfer.dropEffect = valid ? 'move' : 'none'
    setDropIdx(valid ? i : null)
  }
  function onDrop(e, i) {
    if (locked) return
    e.preventDefault()
    const from = dragNodeRef.current
    if (from !== null && from !== i && parents[from] === parents[i]) moveSection(from, i)
    setDragIdx(null)
    setDropIdx(null)
  }
  function onDragEnd() { setDragIdx(null); setDropIdx(null) }

  return (
    <div style={{
      position: 'absolute', top: 44, right: 0, zIndex: 'var(--z-header)',
      width: 280, maxHeight: '70vh',
      background: 'var(--bg-panel)',
      border: '1px solid var(--border)',
      borderRadius: '8px 0 0 8px',
      boxShadow: '-4px 4px 20px rgba(0,0,0,0.4)',
      display: 'flex', flexDirection: 'column',
      overflow: 'hidden',
    }}>
      <div style={{
        padding: '8px 12px',
        borderBottom: '1px solid var(--border)',
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        background: 'var(--bg-toolbar)', flexShrink: 0,
      }}>
        <span style={{ fontSize: '11px', fontWeight: 700, letterSpacing: '0.07em', textTransform: 'uppercase', color: 'var(--text-muted)' }}>
          Bosquejo
        </span>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <span style={{ fontSize: '9px', color: locked ? '#22c55e' : 'var(--text-faint)', fontStyle: 'italic' }}>
            {locked ? 'bloqueado · solo lectura' : 'arrastrá para reordenar (mismo nivel)'}
          </span>
          <button aria-label="Cerrar" onClick={onClose} style={{
            background: 'none', border: 'none', color: 'var(--text-muted)',
            cursor: 'pointer', fontSize: 16, lineHeight: 1, padding: '0 2px'
          }}>✕</button>
        </div>
      </div>
      <div style={{ overflowY: 'auto', padding: '8px 0' }}>
        {headings.length === 0 && (
          <p style={{ padding: '8px 12px', color: 'var(--text-muted)', fontSize: '12px' }}>
            No hay títulos en el sermón.
          </p>
        )}
        {headings.map((h, i) => {
          const isDragging = dragIdx === i
          const isDropTarget = dropIdx === i && dragIdx !== i
          return (
            <div
              key={i}
              draggable={!locked}
              onDragStart={e => onDragStart(e, i)}
              onDragOver={e => onDragOver(e, i)}
              onDrop={e => onDrop(e, i)}
              onDragEnd={onDragEnd}
              onClick={() => goToHeading(h.pos)}
              onMouseEnter={() => setHovered(i)}
              onMouseLeave={() => setHovered(null)}
              style={{
                padding: '6px 12px',
                paddingLeft: h.level === 1 ? 12 : h.level === 2 ? 24 : 36,
                fontSize: h.level === 1 ? '13px' : '12px',
                fontWeight: h.level === 1 ? 700 : 400,
                color: hovered === i ? 'var(--accent)' : h.level === 1 ? 'var(--text)' : 'var(--text-muted)',
                borderLeft: isDropTarget ? '2px solid var(--accent)' : hovered === i ? '2px solid var(--accent)' : h.level === 1 ? '2px solid var(--accent)' : '2px solid transparent',
                borderTop: isDropTarget ? '2px solid var(--accent)' : '2px solid transparent',
                cursor: locked ? 'pointer' : 'grab', transition: 'color 0.15s, background 0.15s, opacity 0.15s',
                background: isDropTarget ? 'var(--bg-hover)' : hovered === i ? 'var(--bg-hover)' : 'transparent',
                borderRadius: '0 6px 6px 0',
                display: 'flex', alignItems: 'center', gap: 6, userSelect: 'none',
                opacity: isDragging ? 0.4 : 1,
                transform: isDragging ? 'scale(0.97)' : 'none',
              }}
            >
              {!locked && <span style={{ fontSize: '10px', opacity: 0.35, cursor: 'grab', flexShrink: 0 }}>⠿</span>}
              <span style={{ opacity: 0.5, flexShrink: 0 }}>{h.level === 1 ? '◆' : h.level === 2 ? '◇' : '·'}</span>
              <span style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{h.text}</span>
              {hovered === i && !isDragging && <span style={{ fontSize: '10px', opacity: 0.5, flexShrink: 0 }}>→</span>}
            </div>
          )
        })}
      </div>
    </div>
  )
}

// ── SaveIndicator ─────────────────────────────────────────────────────────────
export function SaveIndicator({ status }) {
  const labels = {
    pending: { text: 'Sin guardar',      color: 'var(--text-faint)' },
    saving:  { text: 'Guardando...',     color: 'var(--text-muted)' },
    saved:   { text: 'Guardado ✓',       color: '#4ade80'           },
    error:   { text: 'Error al guardar', color: '#f87171'           },
  }
  const label = labels[status]
  // Ancho fijo SIEMPRE (haya o no label) para que el texto variable
  // nunca cambie el ancho de la fila del toolbar y no la haga
  // "wrappear" a una segunda línea, lo cual empuja el editor.
  return (
    <span style={{
      fontSize: '0.7rem',
      color: label ? label.color : 'transparent',
      transition: 'color 0.3s',
      display: 'inline-block',
      width: 100,
      whiteSpace: 'nowrap',
      overflow: 'hidden',
      textOverflow: 'ellipsis',
      flexShrink: 0,
    }}>
      {label ? label.text : ''}
    </span>
  )
}

// ── PinnedNote ───────────────────────────────────────────────────────────────
// Nota anclada a una altura puntual del sermón (fracción 0-1 del alto total
// del contenido) — vive como hijo del contenedor que scrollea, así que se
// mueve junto con el texto: aparece solo cuando llegás cerca de esa parte
// al leer/predicar, no todo el tiempo en una barra fija aparte.
// Se reubica arrastrando el grip (⠿), no con flechas — Pointer Events para
// que funcione igual con mouse, touch o stylus.
export function PinnedNote({ note, bgPreset, scrollRef, contentHeight, gutter = 64, onToggle, onDelete, onReposition }) {
  const [dragging, setDragging] = useState(false)
  const draggingRef = useRef(false)

  function handlePointerDown(e) {
    draggingRef.current = true
    setDragging(true)
    e.currentTarget.setPointerCapture?.(e.pointerId)
    e.stopPropagation()
    e.preventDefault()
  }
  function handlePointerMove(e) {
    if (!draggingRef.current) return
    e.stopPropagation()
    const el = scrollRef.current
    if (!el || !contentHeight) return
    const rect = el.getBoundingClientRect()
    const localY = e.clientY - rect.top + el.scrollTop
    onReposition(note.id, localY / contentHeight)
  }
  function endDrag(e) {
    draggingRef.current = false
    setDragging(false)
    e.currentTarget.releasePointerCapture?.(e.pointerId)
    e.stopPropagation()
  }

  return (
    <div style={{
      position: 'absolute', top: note.position * contentHeight, left: -gutter, width: gutter - 8,
      zIndex: dragging ? 30 : 4,
    }}>
      <div style={{
        background: `${bgPreset.text}10`, border: `1px solid ${bgPreset.text}${dragging ? '55' : '22'}`,
        borderRadius: 6, overflow: 'hidden',
        boxShadow: dragging ? '0 6px 14px rgba(0,0,0,0.3)' : 'none',
      }}>
        <div style={{
          display: 'flex', alignItems: 'center', gap: 2, padding: '3px 4px',
          borderBottom: note.visible ? `1px solid ${bgPreset.text}10` : 'none',
        }}>
          <span
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={endDrag}
            onPointerCancel={endDrag}
            title="Arrastrar para ubicar en otra parte del sermón"
            style={{
              fontSize: 11, color: bgPreset.text, opacity: 0.4,
              cursor: dragging ? 'grabbing' : 'grab', padding: '0 3px',
              touchAction: 'none', lineHeight: 1,
            }}
          >⠿</span>
          <span style={{ flex: 1 }} />
          <button onClick={() => onToggle(note.id)} title={note.visible ? 'Ocultar' : 'Mostrar'}
            style={{ background:'none', border:'none', cursor:'pointer', fontSize:10, color:bgPreset.text, opacity:note.visible?0.6:0.25, padding:'0 3px' }}>
            {note.visible ? '👁' : '🚫'}
          </button>
          <button aria-label="Eliminar" onClick={() => onDelete(note.id)} title="Eliminar"
            style={{ background:'none', border:'none', cursor:'pointer', fontSize:9, color:bgPreset.text, opacity:0.35, padding:'0 3px' }}>
            ✕
          </button>
        </div>
        {note.visible && (
          <div style={{ padding:'5px 6px', fontSize:10.5, lineHeight:1.4, color:bgPreset.text, opacity:0.8, wordBreak:'break-word' }}>
            {note.text}
          </div>
        )}
      </div>
    </div>
  )
}

// ── RenderDocAsHtml ───────────────────────────────────────────────────────────
export function RenderDocAsHtml({ doc, textColor, bgColor = '#ffffff', lineHeight = 1.9, highlights = [], wordHighlights = {}, activeTool = null }) {
  if (!doc?.content) return null

  const HL_STYLE = {
    'hl-yellow': { background: '#fef08a', color: '#1a1a1a', borderRadius: 2, padding: '0 1px' },
    'hl-blue':   { background: 'transparent', color: '#3b82f6', textDecoration: 'underline' },
    'hl-red':    { background: 'transparent', color: '#ef4444', textDecoration: 'underline' },
  }

  // Renderiza texto dividiéndolo en palabras individuales con data-word-id para touch painting
  function renderTextAsWords(text, baseStyle, wordCounter) {
    if (!text) return null
    // Dividir preservando espacios
    const tokens = text.split(/(\s+)/)
    return tokens.map((token, i) => {
      if (/^\s+$/.test(token)) return token
      const wordId = `w${wordCounter.n++}`
      const hl = wordHighlights[wordId]
      const hlStyle = hl ? HL_STYLE[hl] || {} : {}
      return (
        <span
          key={i}
          data-word-id={wordId}
          style={{
            ...baseStyle,
            ...hlStyle,
            cursor: activeTool ? 'crosshair' : 'inherit',
            borderRadius: 2,
          }}
        >{token}</span>
      )
    })
  }

  function renderInline(content, wordCounter) {
    if (!content) return null
    return content.map((leaf, i) => {
      const text = leaf.text || ''
      if (!leaf.marks?.length) {
        return <span key={i} style={{ color: 'inherit' }}>{renderTextAsWords(text, { color: 'inherit' }, wordCounter)}</span>
      }
      // 'inherit': el color lo define el bloque padre (p, h1…); así los títulos pueden llevar el suyo
      let baseStyle = { color: 'inherit' }
      let wrapper = null
      for (const mark of leaf.marks) {
        if (mark.type === 'bold')      baseStyle = { ...baseStyle, fontWeight: 'bold' }
        if (mark.type === 'italic')    baseStyle = { ...baseStyle, fontStyle: 'italic' }
        if (mark.type === 'underline') baseStyle = { ...baseStyle, textDecoration: 'underline' }
        if (mark.type === 'strike')    baseStyle = { ...baseStyle, textDecoration: 'line-through' }
        if (mark.type === 'code')      baseStyle = { ...baseStyle, fontFamily: 'monospace', fontSize: '0.9em' }
        if (mark.type === 'textStyle' && mark.attrs?.color) {
          const c = mark.attrs.color
          const isLightBg    = ['#ffffff','#fdf6e3','#f0f0f0'].includes(bgColor)
          const isLightColor = /^#[89a-fA-F][0-9a-fA-F]{5}$/.test(c)
          baseStyle = { ...baseStyle, color: (!isLightBg || !isLightColor) ? c : textColor }
        }
        if (mark.type === 'highlight')
          baseStyle = { ...baseStyle, background: mark.attrs?.color || '#fef08a', color: '#1a1a1a', borderRadius: 2, padding: '0 1px' }
      }
      return <span key={i}>{renderTextAsWords(text, baseStyle, wordCounter)}</span>
    })
  }

  function renderParagraphContent(node, wordCounter) {
    if (!node.content) return null
    return node.content.map((child, i) => {
      if (child.type === 'text') return <span key={i}>{renderInline([child], wordCounter)}</span>
      if (child.type === 'hardBreak') return <br key={i} />
      return null
    })
  }

  let headingIndex = 0
  const wordCounter = { n: 0 }

  function renderNode(node, i) {
    switch (node.type) {
      case 'heading': {
        const Tag   = `h${node.attrs?.level || 2}`
        const sizes = { 1:'1.9em', 2:'1.35em', 3:'1.1em' }
        const id    = `fs-heading-${headingIndex++}`
        // En fondos oscuros, los títulos de 1.er y 2.º nivel van en dorado sobrio
        const level = node.attrs?.level || 2
        const goldTitle = level <= 2 && isLightText(textColor)
        return (
          <Tag key={i} id={id} style={{
            color: goldTitle ? '#d9b84c' : textColor, fontWeight: 600, fontFamily: 'var(--font-serif)',
            margin: `${lineHeight * 0.7}em 0 ${lineHeight * 0.25}em`,
            fontSize: sizes[node.attrs?.level] || '1.2em', lineHeight: 1.25,
          }}>
            {renderParagraphContent(node, wordCounter)}
          </Tag>
        )
      }
      case 'paragraph': {
        const cnt    = renderParagraphContent(node, wordCounter)
        const hasContent = node.content?.some(c => c.text?.trim())
        if (!hasContent) return <div key={i} style={{ height: '0.5em' }} />
        return <p key={i} style={{ color: textColor, margin: `${lineHeight * 0.3}em 0`, lineHeight }}>{cnt}</p>
      }
      case 'blockquote':
        return (
          <blockquote key={i} style={{
            borderLeft: `3px solid ${textColor}44`, paddingLeft: 16,
            margin: `${lineHeight * 0.4}em 0`,
            color: textColor, opacity: 0.85, fontStyle:'italic', lineHeight,
          }}>
            {node.content?.map((child, j) => renderNode(child, j))}
          </blockquote>
        )
      case 'bulletList':
        return (
          <ul key={i} style={{ color:textColor, margin:`${lineHeight*0.3}em 0`, paddingLeft:'1.5em', lineHeight }}>
            {node.content?.map((item, j) => renderNode(item, j))}
          </ul>
        )
      case 'orderedList':
        return (
          <ol key={i} style={{ color:textColor, margin:`${lineHeight*0.3}em 0`, paddingLeft:'1.5em', lineHeight }}>
            {node.content?.map((item, j) => renderNode(item, j))}
          </ol>
        )
      case 'listItem':
        return (
          <li key={i} style={{ color:textColor, marginBottom:'0.2em', opacity:1 }}>
            {node.content?.map((child, j) => {
              if (child.type === 'paragraph') return <span key={j} style={{ color:textColor }}>{renderParagraphContent(child, wordCounter)}</span>
              return renderNode(child, j)
            })}
          </li>
        )
      case 'horizontalRule':
        return <hr key={i} style={{ border:'none', borderTop:`1px solid ${textColor}22`, margin:`${lineHeight*0.5}em 0` }} />
      case 'image':
        return node.attrs?.src
          ? <img key={i} src={node.attrs.src} alt={node.attrs.alt||''} style={{ maxWidth:'100%', borderRadius:6, margin:`${lineHeight*0.3}em 0` }} />
          : null
      default: return null
    }
  }

  return doc.content.map((node, i) => renderNode(node, i))
}

// ── Constantes de FullscreenReadMode ─────────────────────────────────────────
export const READ_BG_PRESETS = [
  { label: 'Púlpito',    value: '#0c0e13', text: '#ece6d6' }, // por defecto: casi negro, texto marfil
  { label: 'Noche',      value: '#1a1a2e', text: '#e8e8e8' },
  { label: 'Oscuro',     value: '#121212', text: '#e0e0e0' },
  { label: 'Crema',      value: '#fdf6e3', text: '#2a1a00' },
  { label: 'Blanco',     value: '#ffffff', text: '#1a1a1a' },
  { label: 'Gris claro', value: '#f0f0f0', text: '#1a1a1a' },
]

// ¿El texto es claro? (⇒ el fondo es oscuro)
function isLightText(hex) {
  const m = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex || '')
  if (!m) return false
  const [r, g, b] = [m[1], m[2], m[3]].map(x => parseInt(x, 16))
  return (0.299 * r + 0.587 * g + 0.114 * b) > 150
}

function miniBtnStyle(bgPreset) {
  return {
    background: 'transparent', border: 'none',
    color: bgPreset.text, cursor: 'pointer',
    fontSize: 13, fontWeight: 500,
    padding: '4px 6px', borderRadius: 5,
    transition: 'opacity 0.15s',
  }
}

// ── FullscreenReadMode ────────────────────────────────────────────────────────
export function FullscreenReadMode({ editor, docJson, onClose, sermonKey = 'new' }) {
  const [fontSize,    setFontSize]    = useState(() => parseInt(localStorage.getItem('fs-font-size')    || '22'))
  const [lineHeight,  setLineHeight]  = useState(() => parseFloat(localStorage.getItem('fs-line-height')|| '1.9'))
  const [showOutline, setShowOutline] = useState(false)
  const [bgPreset,    setBgPreset]    = useState(() => READ_BG_PRESETS.find(p => p.label === localStorage.getItem('fs-bg')) || READ_BG_PRESETS[0])
  const [showBgPicker,setShowBgPicker]= useState(false)
  const [bgPickerPos, setBgPickerPos] = useState(null)
  const bgBtnRef = useRef(null)
  const [progress,    setProgress]    = useState(0)
  const [timerSecs,   setTimerSecs]   = useState(0)
  const [timerRunning,setTimerRunning]= useState(false)
  const [wakeLock,    setWakeLock]    = useState(null)
  const [wakeActive,  setWakeActive]  = useState(false)
  // Efímeras a propósito: son para leer mientras se predica, no para
  // guardar. Viven solo en memoria (lib/readMarks.js): sobreviven a cerrar y
  // reabrir "Pantalla" o a cambiar de panel, pero no van a Supabase ni a
  // ningún storage — recargar o cerrar la app las borra. Nunca se mezclan
  // entre sermones distintos.
  const textFp = useMemo(() => textFingerprint(editor?.getText() || ''), [editor, docJson])
  const [initialMarks] = useState(() => getReadMarks(sermonKey, textFp))
  const [notes,       setNotes]       = useState(initialMarks.notes)
  const [showNoteInput, setShowNoteInput] = useState(false)
  const [noteText,      setNoteText]      = useState('')
  const [activeTool,    setActiveTool]    = useState(null)
  const [wordHighlights, setWordHighlights] = useState(initialMarks.wordHighlights) // { wordId: tool }
  useEffect(() => { setReadMarks(sermonKey, textFp, { notes, wordHighlights }) }, [sermonKey, textFp, notes, wordHighlights])
  const isPainting = useRef(false)
  const scrollRef = useRef(null)
  const contentRef = useRef(null) // el bloque de texto centrado — las notas se anclan a su alto total, no al de la ventana
  const timerRef  = useRef(null)

  const setFontSizePref   = (v) => { setFontSize(v);   localStorage.setItem('fs-font-size',   v) }
  const setLineHeightPref = (v) => { setLineHeight(v); localStorage.setItem('fs-line-height', v) }

  function saveNotes(n) { setNotes(n) }
  // La nota nueva se ancla a donde estás leyendo AHORA (fracción del alto
  // total del contenido) — así aparece ya cerca de donde la escribiste, sin
  // tener que arrastrarla manualmente cada vez. Después se puede reacomodar
  // arrastrando el pin.
  function addNote() {
    if (!noteText.trim()) return
    const el = scrollRef.current
    const position = el && contentHeight > 0 ? el.scrollTop / contentHeight : 0
    saveNotes([...notes, { id: Date.now(), text: noteText.trim(), visible: true, position }])
    setNoteText('')
    setShowNoteInput(false)
  }
  function toggleNote(id)  { saveNotes(notes.map(n => n.id === id ? { ...n, visible: !n.visible } : n)) }
  function deleteNote(id)  { saveNotes(notes.filter(n => n.id !== id)) }
  function repositionNote(id, position) {
    saveNotes(notes.map(n => n.id === id ? { ...n, position: Math.max(0, Math.min(1, position)) } : n))
  }

  // Alto real del contenido — cambia con el tamaño de letra, el interlineado,
  // o simplemente al cargar un sermón distinto. Sin esto, las notas ancladas
  // quedarían mal ubicadas cada vez que el texto cambia de tamaño.
  const [contentHeight, setContentHeight] = useState(0)
  useEffect(() => {
    const el = contentRef.current
    if (!el || typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(entries => {
      const h = entries[0]?.contentRect?.height
      if (h) setContentHeight(h)
    })
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  // Ancho real disponible para las notas al margen. El texto vive en una
  // columna centrada de hasta 860px — en una tablet esa columna casi llena
  // la pantalla, así que el margen (padding de 60px) ya se aprovecha bien.
  // En una PC con ventana ancha sobra mucho más espacio vacío al costado:
  // sin esto, la nota quedaba angosta desperdiciando esa pantalla. Se
  // recalcula si se cambia el tamaño de la ventana.
  const [sideGutter, setSideGutter] = useState(64)
  useEffect(() => {
    const el = scrollRef.current
    if (!el || typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(entries => {
      const w = entries[0]?.contentRect?.width
      if (!w) return
      const extra = (w - 860) / 2 // espacio vacío a cada lado cuando la columna de texto no llena el ancho
      const gutter = 60 + Math.max(0, extra) - 8 // 60 = padding del contenedor; -8 deja un pequeño respiro con el texto
      setSideGutter(Math.max(64, Math.min(220, gutter)))
    })
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  useEffect(() => {
    if (timerRunning) { timerRef.current = setInterval(() => setTimerSecs(s => s + 1), 1000) }
    else clearInterval(timerRef.current)
    return () => clearInterval(timerRef.current)
  }, [timerRunning])

  async function toggleWakeLock() {
    if (wakeActive && wakeLock) { await wakeLock.release(); setWakeLock(null); setWakeActive(false); return }
    try {
      const wl = await navigator.wakeLock.request('screen')
      setWakeLock(wl); setWakeActive(true)
      wl.addEventListener('release', () => { setWakeActive(false); setWakeLock(null) })
    } catch { /* no soportado */ }
  }

  function handleScroll(e) {
    const el  = e.currentTarget
    const max = el.scrollHeight - el.clientHeight
    setProgress(max > 0 ? Math.round((el.scrollTop / max) * 100) : 0)
  }

  useEffect(() => {
    const handler = (e) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', handler)
    return () => { window.removeEventListener('keydown', handler); if (wakeLock) wakeLock.release().catch(() => {}) }
  }, [onClose, wakeLock])

  const isLight = ['#ffffff','#fdf6e3','#f0f0f0'].includes(bgPreset.value)

  // bosquejo dentro del fullscreen
  const fsHeadings = useMemo(() => {
    const result = []
    if (editor) {
      editor.state.doc.descendants((node, pos) => {
        if (node.type.name === 'heading')
          result.push({ level: node.attrs?.level || 1, text: node.textContent, pos })
      })
    }
    return result
  }, [docJson, editor])

  return (
    <div style={{
      position:'fixed',
      top:'var(--offline-bar-height, 0px)', left:0, right:0, bottom:0,
      zIndex:'var(--z-fullscreen)', background:bgPreset.value, display:'flex', flexDirection:'column',
      transition:'top 0.2s ease',
    }}>

      {/* Barra de progreso */}
      <div style={{ height:3, background:`${bgPreset.text}15`, flexShrink:0 }}>
        <div style={{ height:'100%', width:`${progress}%`, background:bgPreset.text, opacity:0.35, transition:'width 0.2s' }} />
      </div>

      {/* Barra superior */}
      <div style={{
        display:'flex', alignItems:'center',
        padding:'7px 16px', gap:14, flexShrink:0,
        background:bgPreset.value, borderBottom:`1px solid ${bgPreset.text}18`,
        overflowX:'auto', overflowY:'hidden', WebkitOverflowScrolling:'touch',
        scrollbarWidth:'thin',
      }}>
        <div style={{ display:'flex', alignItems:'center', gap:4, flexShrink:0 }}>
          <button aria-label="Reducir tamaño de letra" onClick={() => setFontSizePref(Math.max(14, fontSize - 2))} style={miniBtnStyle(bgPreset)}>A−</button>
          <span style={{ fontSize:10, color:bgPreset.text, opacity:0.4, minWidth:24, textAlign:'center' }}>{fontSize}</span>
          <button aria-label="Aumentar tamaño de letra" onClick={() => setFontSizePref(Math.min(42, fontSize + 2))} style={miniBtnStyle(bgPreset)}>A+</button>
          <div style={{ width:1, height:14, background:`${bgPreset.text}20`, margin:'0 3px' }} />
          {[{v:1.4,l:'1×'},{v:1.9,l:'1.5×'},{v:2.4,l:'2×'},{v:3.0,l:'2.5×'}].map(opt => (
            <button key={opt.v} onClick={() => setLineHeightPref(opt.v)} style={{
              ...miniBtnStyle(bgPreset), fontSize:10,
              opacity: lineHeight === opt.v ? 1 : 0.3,
              border: lineHeight === opt.v ? `1px solid ${bgPreset.text}55` : '1px solid transparent',
              borderRadius:4, padding:'2px 4px',
            }}>{opt.l}</button>
          ))}
        </div>

        <div style={{ width:1, height:14, background:`${bgPreset.text}20`, flexShrink:0 }} />

        <div style={{ display:'flex', alignItems:'center', gap:6, flexShrink:0 }}>
          <span style={{
            fontSize:14, fontWeight:700, fontFamily:'monospace',
            color: timerSecs >= 1800 ? 'var(--danger)' : timerSecs >= 1500 ? '#f97316' : bgPreset.text,
            minWidth:46, textAlign:'center', letterSpacing:'0.05em',
            opacity: timerSecs === 0 && !timerRunning ? 0.25 : 1, transition:'color 0.3s',
          }}>{Math.floor(timerSecs/60).toString().padStart(2,'0')}:{(timerSecs%60).toString().padStart(2,'0')}</span>
          {!timerRunning
            ? <button aria-label="Iniciar" onClick={() => setTimerRunning(true)}  style={{ ...miniBtnStyle(bgPreset), fontSize:12, padding:'2px 5px', opacity:0.6 }}>▶</button>
            : <button aria-label="Pausar" onClick={() => setTimerRunning(false)} style={{ ...miniBtnStyle(bgPreset), fontSize:12, padding:'2px 5px', opacity:0.8 }}>⏸</button>
          }
          <button aria-label="Detener" onClick={() => { setTimerRunning(false); setTimerSecs(0) }}
            style={{ ...miniBtnStyle(bgPreset), fontSize:11, padding:'2px 5px', opacity:timerSecs===0?0.15:0.5 }}
            disabled={timerSecs===0}>■</button>
          <div style={{ width:1, height:14, background:`${bgPreset.text}20`, margin:'0 2px' }} />
          <span style={{ fontSize:10, color:bgPreset.text, opacity:0.3, letterSpacing:'0.04em' }}>{progress}%</span>
        </div>

        <div style={{ width:1, height:14, background:`${bgPreset.text}20`, flexShrink:0 }} />

        <div style={{ display:'flex', alignItems:'center', gap:5, flexShrink:0 }}>
          {'wakeLock' in navigator && (
            <button onClick={toggleWakeLock}
              title={wakeActive ? 'Apagar bloqueo de pantalla' : 'Mantener pantalla encendida'}
              style={{
                ...miniBtnStyle(bgPreset),
                border:`1px solid ${bgPreset.text}${wakeActive?'88':'33'}`,
                padding:'3px 7px', borderRadius:5, fontSize:11,
                background: wakeActive ? `${bgPreset.text}18` : 'transparent',
                display:'flex', alignItems:'center', gap:4,
              }}
            >
              <span style={{ fontSize:13 }}>{wakeActive ? '🔆' : '📱'}</span>
            </button>
          )}
          {/* Fondo */}
          <div style={{ position:'relative' }}>
            <button ref={bgBtnRef} onClick={() => {
                if (!showBgPicker && bgBtnRef.current) {
                  const r = bgBtnRef.current.getBoundingClientRect()
                  setBgPickerPos({ top: r.bottom + 4, right: window.innerWidth - r.right })
                }
                setShowBgPicker(p => !p)
              }}
              title="Color de fondo"
              style={{
                ...miniBtnStyle(bgPreset),
                border:`1px solid ${bgPreset.text}33`,
                padding:'3px 7px', borderRadius:5, fontSize:11,
                display:'flex', alignItems:'center', gap:4,
              }}
            >
              <span style={{ width:10, height:10, borderRadius:'50%', background:bgPreset.value, border:`1px solid ${bgPreset.text}44`, display:'inline-block' }} />
              Fondo
            </button>
            {showBgPicker && bgPickerPos && (
              <div style={{
                position:'fixed', top:bgPickerPos.top, right:bgPickerPos.right, zIndex:'var(--z-popover)',
                background:'var(--bg-panel)', border:'1px solid var(--border)',
                borderRadius:8, padding:6, boxShadow:'0 4px 16px rgba(0,0,0,0.3)',
                display:'flex', flexDirection:'column', gap:3, minWidth:120,
              }}>
                {READ_BG_PRESETS.map(p => (
                  <button key={p.value} onClick={() => { setBgPreset(p); localStorage.setItem('fs-bg', p.label); setShowBgPicker(false) }}
                    style={{
                      display:'flex', alignItems:'center', gap:7, padding:'5px 8px',
                      borderRadius:5, border: p.value===bgPreset.value ? '1px solid var(--accent)' : '1px solid transparent',
                      background: p.value===bgPreset.value ? 'var(--bg-hover)' : 'transparent',
                      cursor:'pointer', fontSize:'12px', color:'var(--text)', textAlign:'left',
                    }}
                  >
                    <span style={{ width:14, height:14, borderRadius:'50%', background:p.value, border:'1px solid #88888844', display:'inline-block', flexShrink:0 }} />
                    {p.label}
                  </button>
                ))}
              </div>
            )}
          </div>
          {/* Herramientas de marcado */}
          {[
            { id:'hl-yellow', emoji:'🟡', title:'Resaltar amarillo' },
            { id:'hl-blue',   emoji:'🔵', title:'Subrayar azul'    },
            { id:'hl-red',    emoji:'🔴', title:'Subrayar rojo'    },
          ].map(tool => (
            <button key={tool.id} onClick={() => setActiveTool(t => t === tool.id ? null : tool.id)}
              title={tool.title}
              style={{
                ...miniBtnStyle(bgPreset), fontSize:14, padding:'2px 5px',
                background: activeTool===tool.id ? `${bgPreset.text}22` : 'transparent',
                border:`1px solid ${activeTool===tool.id ? bgPreset.text+'66' : 'transparent'}`,
                borderRadius:5,
              }}
            >{tool.emoji}</button>
          ))}
          {Object.keys(wordHighlights).length > 0 && (
            <button onClick={() => setWordHighlights({})} title="Borrar resaltados"
              style={{ ...miniBtnStyle(bgPreset), fontSize:11, padding:'2px 5px', opacity:0.6 }}>✕hl</button>
          )}
          <button aria-label="Agregar nota al margen" onClick={() => setShowNoteInput(p => !p)} title="Agregar nota al margen"
            style={{
              ...miniBtnStyle(bgPreset), fontSize:13, padding:'2px 6px',
              border:`1px solid ${bgPreset.text}33`, borderRadius:5,
              background: showNoteInput ? `${bgPreset.text}15` : 'transparent',
            }}>📎</button>
          <button aria-label="Bosquejo" onClick={() => setShowOutline(p => !p)} title="Bosquejo"
            style={{
              ...miniBtnStyle(bgPreset), fontSize:11, padding:'3px 7px',
              border:`1px solid ${bgPreset.text}${showOutline?'66':'33'}`,
              borderRadius:5,
              background: showOutline ? `${bgPreset.text}15` : 'transparent',
            }}>☰</button>
          <button aria-label="Cerrar (Esc)" onClick={onClose} title="Cerrar (Esc)"
            style={{
              ...miniBtnStyle(bgPreset),
              border:`1px solid ${bgPreset.text}33`,
              padding:'3px 7px', borderRadius:5, fontSize:11,
            }}>✕</button>
        </div>
      </div>

      {/* Input nueva nota */}
      {showNoteInput && (
        <div style={{
          padding:'8px 16px', flexShrink:0,
          borderBottom:`1px solid ${bgPreset.text}15`,
          background:`${bgPreset.text}07`,
          display:'flex', gap:6, alignItems:'center',
        }}>
          <input autoFocus value={noteText} onChange={e => setNoteText(e.target.value)}
            onKeyDown={e => { if(e.key==='Enter') addNote(); if(e.key==='Escape') setShowNoteInput(false) }}
            placeholder="Escribí una nota rápida..."
            style={{
              flex:1, padding:'6px 10px', fontSize:13,
              background:'transparent', border:`1px solid ${bgPreset.text}33`,
              borderRadius:6, color:bgPreset.text, outline:'none',
            }} />
          <button onClick={addNote} style={{ padding:'6px 12px', borderRadius:6, fontSize:12, fontWeight:600, background:bgPreset.text, color:bgPreset.value, border:'none', cursor:'pointer' }}>Agregar</button>
          <button aria-label="Cerrar" onClick={() => setShowNoteInput(false)} style={{ padding:'6px 8px', borderRadius:6, fontSize:12, background:'transparent', border:`1px solid ${bgPreset.text}33`, color:bgPreset.text, cursor:'pointer' }}>✕</button>
        </div>
      )}

      {/* Contenido */}
      <div style={{ flex:1, display:'flex', overflow:'hidden', position:'relative' }}>
        <div ref={scrollRef} onScroll={handleScroll}
          onPointerDown={e => {
            if (!activeTool) return
            isPainting.current = true
            // Captura el puntero: el arrastre sigue funcionando aunque el
            // cursor/dedo salga momentáneamente del elemento.
            e.currentTarget.setPointerCapture?.(e.pointerId)
            e.preventDefault() // evitar scroll/selección mientras pinta
            const el = document.elementFromPoint(e.clientX, e.clientY)
            const wordId = el?.dataset?.wordId
            if (wordId) {
              setWordHighlights(prev => {
                if (prev[wordId] === activeTool) return prev
                return { ...prev, [wordId]: activeTool }
              })
            }
          }}
          onPointerMove={e => {
            if (!activeTool || !isPainting.current) return
            e.preventDefault()
            const el = document.elementFromPoint(e.clientX, e.clientY)
            const wordId = el?.dataset?.wordId
            if (wordId) {
              setWordHighlights(prev => {
                if (prev[wordId] === activeTool) return prev
                return { ...prev, [wordId]: activeTool }
              })
            }
          }}
          onPointerUp={() => { isPainting.current = false }}
          onPointerCancel={() => { isPainting.current = false }}
          style={{ flex:1, overflowY:'auto', padding:'48px 60px', touchAction: activeTool ? 'none' : 'pan-y' }}
        >
          <div ref={contentRef} style={{ maxWidth:860, margin:'0 auto', fontSize, lineHeight, color:bgPreset.text, position:'relative', fontFamily:'var(--font-serif)' }}>
            {activeTool && (
              <div style={{ fontSize:11, color:bgPreset.text, opacity:0.4, marginBottom:16, fontStyle:'italic', textAlign:'center' }}>
                Pasá el dedo por el texto para {activeTool==='hl-yellow' ? 'resaltar' : activeTool==='hl-blue' ? 'subrayar en azul' : 'subrayar en rojo'}
              </div>
            )}
            <div className="fullscreen-read-content" style={{ color: bgPreset.text }}>
              {editor && <RenderDocAsHtml doc={docJson} textColor={bgPreset.text} bgColor={bgPreset.value} lineHeight={lineHeight} wordHighlights={wordHighlights} activeTool={activeTool} />}
            </div>
            {notes.map(n => (
              <PinnedNote key={n.id} note={n} bgPreset={bgPreset}
                scrollRef={scrollRef} contentHeight={contentHeight} gutter={sideGutter}
                onToggle={() => toggleNote(n.id)} onDelete={() => deleteNote(n.id)}
                onReposition={repositionNote}
              />
            ))}
          </div>
          {/* Bosquejo flotante */}
          {showOutline && (
            <div style={{
              position:'absolute', top:0, right:0, bottom:0, width:220, overflowY:'auto',
              borderLeft:`1px solid ${bgPreset.text}22`, padding:'24px 0',
              background: isLight ? `${bgPreset.value}f5` : `${bgPreset.value}f2`,
              backdropFilter:'blur(8px)',
            }}>
              <div style={{ padding:'0 16px 12px', fontSize:10, fontWeight:700, letterSpacing:'0.08em', textTransform:'uppercase', color:bgPreset.text, opacity:0.4 }}>
                Bosquejo
              </div>
              {fsHeadings.map((h, i) => (
                <div key={i}
                  onClick={() => { const el = document.getElementById(`fs-heading-${i}`); if(el) el.scrollIntoView({ behavior:'smooth', block:'start' }); setShowOutline(false) }}
                  style={{
                    padding:'5px 16px', paddingLeft: h.level===1?16:h.level===2?28:40,
                    fontSize: h.level===1?12:11, fontWeight: h.level===1?700:400,
                    color:bgPreset.text, opacity: h.level===1?0.85:0.55,
                    cursor:'pointer', transition:'opacity 0.15s',
                    overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap',
                  }}
                  onMouseEnter={e => e.currentTarget.style.opacity = 1}
                  onMouseLeave={e => e.currentTarget.style.opacity = h.level===1 ? '0.85' : '0.55'}
                >
                  {h.level===1?'◆ ':h.level===2?'◇ ':'· '}{h.text}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

// ── PresentationMode ──────────────────────────────────────────────────────────
const pBtn = {
  background:'none', border:'1px solid #2a2a2a',
  color:'#888', borderRadius:5,
  padding:'5px 12px', cursor:'pointer', fontSize:16,
  transition:'all 0.15s',
}

export function PresentationMode({ content, onClose }) {
  const [idx,       setIdx]       = useState(0)
  const [timerSecs, setTimerSecs] = useState(0)
  const [timerOn,   setTimerOn]   = useState(false)
  const timerRef        = useRef(null)
  const slideContentRef = useRef(null)
  const slides          = extractSlides(content)

  useEffect(() => {
    if (timerOn) { timerRef.current = setInterval(() => setTimerSecs(s => s + 1), 1000) }
    else clearInterval(timerRef.current)
    return () => clearInterval(timerRef.current)
  }, [timerOn])

  useEffect(() => {
    const handler = (e) => {
      if (e.key === 'ArrowRight') setIdx(i => Math.min(i + 1, slides.length - 1))
      if (e.key === 'ArrowLeft')  setIdx(i => Math.max(i - 1, 0))
      if (e.key === 'ArrowDown')  { e.preventDefault(); slideContentRef.current?.scrollBy({ top:  120, behavior:'smooth' }) }
      if (e.key === 'ArrowUp')    { e.preventDefault(); slideContentRef.current?.scrollBy({ top: -120, behavior:'smooth' }) }
      if (e.key === 'Escape') onClose()
      if (e.key === ' ')     { e.preventDefault(); setTimerOn(t => !t) }
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [slides.length, onClose])

  useEffect(() => { if (slideContentRef.current) slideContentRef.current.scrollTop = 0 }, [idx])

  if (!slides.length) return null
  const current    = slides[idx]
  const timerColor = timerSecs >= 1800 ? '#ef4444' : timerSecs >= 1500 ? '#f97316' : '#666'

  return (
    <div style={{
      position:'fixed', inset:0, background:'#000', zIndex:'var(--z-presentation)',
      display:'flex', flexDirection:'column', alignItems:'center', justifyContent:'center',
      padding:'80px 60px', cursor:'pointer', userSelect:'none',
    }} onClick={() => setIdx(i => Math.min(i + 1, slides.length - 1))}>

      <div ref={slideContentRef} style={{
        maxWidth:860, width:'100%', maxHeight:'calc(100vh - 120px)',
        overflowY:'auto', scrollbarWidth:'thin', scrollbarColor:'#222 transparent',
        fontSize: current.isHeading
          ? (current.level===1 ? 'clamp(28px,5vw,52px)' : 'clamp(22px,4vw,38px)')
          : current.isVerse ? 'clamp(16px,3vw,26px)' : 'clamp(18px,3.5vw,30px)',
        fontWeight: current.isHeading ? 700 : 400,
        fontStyle:  current.isVerse ? 'italic' : 'normal',
        color:    current.isHeading ? '#f0c060' : current.isVerse ? '#93c5fd' : '#f0f0f0',
        textAlign: current.isVerse || current.isList ? 'left' : 'center',
        lineHeight: 1.6, fontFamily: 'var(--font-serif)',
        borderLeft: current.isVerse ? '3px solid var(--accent)' : 'none',
        paddingLeft: current.isVerse ? 28 : 0,
        paddingBottom: 8,
        whiteSpace: current.isList ? 'pre-line' : 'normal',
      }}>
        {current.text}
      </div>

      <div style={{
        position:'fixed', bottom:0, left:0, right:0,
        padding:'14px 24px', display:'flex', justifyContent:'space-between', alignItems:'center',
        background:'rgba(0,0,0,0.85)', borderTop:'1px solid #1a1a1a',
      }} onClick={e => e.stopPropagation()}>
        <div style={{ display:'flex', alignItems:'center', gap:8 }}>
          <span style={{ fontSize:15, fontWeight:700, fontFamily:'monospace', color:timerColor, minWidth:48, transition:'color 0.3s', opacity:timerSecs===0&&!timerOn?0.3:1 }}>
            {Math.floor(timerSecs/60).toString().padStart(2,'0')}:{(timerSecs%60).toString().padStart(2,'0')}
          </span>
          <button onClick={() => setTimerOn(t => !t)} style={pBtn}>{timerOn ? '⏸' : '▶'}</button>
          <button aria-label="Detener" onClick={() => { setTimerOn(false); setTimerSecs(0) }} style={{ ...pBtn, opacity:timerSecs===0?0.2:0.6 }} disabled={timerSecs===0}>■</button>
        </div>
        <div style={{ display:'flex', alignItems:'center', gap:10 }}>
          <button aria-label="Anterior" onClick={() => setIdx(i => Math.max(i - 1, 0))} style={pBtn} disabled={idx===0}>‹</button>
          <span style={{ color:'#444', fontSize:12, minWidth:50, textAlign:'center' }}>{idx+1} / {slides.length}</span>
          <button aria-label="Siguiente" onClick={() => setIdx(i => Math.min(i + 1, slides.length - 1))} style={pBtn} disabled={idx===slides.length-1}>›</button>
        </div>
        <button aria-label="Cerrar" onClick={onClose} style={{ ...pBtn, color:'#555' }}>✕</button>
      </div>

      <div style={{ position:'fixed', top:0, left:0, right:0, height:2, background:'#111' }}>
        <div style={{ height:'100%', background:'var(--accent-fill)', width:`${((idx+1)/slides.length)*100}%`, transition:'width 0.3s' }} />
      </div>
    </div>
  )
}

// ── useVoiceDictation ─────────────────────────────────────────────────────────
const CHUNK_INTERVAL_MS = 30000
const CHUNK_INTERVAL_S  = CHUNK_INTERVAL_MS / 1000

export function useVoiceDictation(editor, apiUrl) {
  const [recording,       setRecording]       = useState(false)
  const [error,           setError]           = useState('')
  const [transcribing,    setTranscribing]    = useState(false)
  const [countdown,       setCountdown]       = useState(CHUNK_INTERVAL_S)
  const [audioLevel,      setAudioLevel]      = useState(0)   // 0–100
  const [lastTranscript,  setLastTranscript]  = useState('')  // último texto insertado
  const mediaRecorderRef  = useRef(null)
  const chunksRef         = useRef([])
  const intervalRef       = useRef(null)
  const countdownRef      = useRef(null)
  const streamRef         = useRef(null)
  const mimeTypeRef       = useRef('audio/webm')
  const recordingRef      = useRef(false)
  const analyserRef       = useRef(null)
  const audioCtxRef       = useRef(null)
  const animFrameRef      = useRef(null)

  function startCountdown() {
    clearInterval(countdownRef.current)
    setCountdown(CHUNK_INTERVAL_S)
    countdownRef.current = setInterval(() => {
      setCountdown(s => {
        if (s <= 1) { return CHUNK_INTERVAL_S } // se reinicia cuando el chunk se corta
        return s - 1
      })
    }, 1000)
  }

  function stopCountdown() {
    clearInterval(countdownRef.current)
    setCountdown(CHUNK_INTERVAL_S)
  }

  // ── Analizador de nivel de audio ──────────────────────────────────────────
  function startAudioAnalyser(stream) {
    try {
      audioCtxRef.current  = new (window.AudioContext || window.webkitAudioContext)()
      analyserRef.current  = audioCtxRef.current.createAnalyser()
      analyserRef.current.fftSize = 256
      const source = audioCtxRef.current.createMediaStreamSource(stream)
      source.connect(analyserRef.current)
      const buf = new Uint8Array(analyserRef.current.frequencyBinCount)
      function tick() {
        analyserRef.current.getByteFrequencyData(buf)
        const avg = buf.reduce((a, b) => a + b, 0) / buf.length
        setAudioLevel(Math.min(100, Math.round(avg * 2.2)))
        animFrameRef.current = requestAnimationFrame(tick)
      }
      tick()
    } catch {}
  }

  function stopAudioAnalyser() {
    cancelAnimationFrame(animFrameRef.current)
    setAudioLevel(0)
    try { audioCtxRef.current?.close() } catch {}
    analyserRef.current = null
    audioCtxRef.current = null
  }

  function getSupportedMimeType() {
    const types = ['audio/webm;codecs=opus','audio/webm','audio/ogg;codecs=opus','audio/mp4']
    return types.find(t => MediaRecorder.isTypeSupported(t)) || ''
  }

  async function transcribeChunk(chunks) {
    if (chunks.length === 0) return
    const blob   = new Blob(chunks, { type: mimeTypeRef.current })
    const base64 = await new Promise((res, rej) => {
      const reader    = new FileReader()
      reader.onload   = () => res(reader.result.split(',')[1])
      reader.onerror  = rej
      reader.readAsDataURL(blob)
    })
    setTranscribing(true)
    try {
      const resp = await apiFetch(`${apiUrl}/api/transcribe`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ audioBase64: base64, mimeType: mimeTypeRef.current }),
      })
      const data = await resp.json()
      if (!resp.ok) throw new Error(data.error || `Error ${resp.status}`)
      if (data.text && editor && editor.isEditable) {
        const { state } = editor
        const { from }  = state.selection
        const before    = from > 1 ? state.doc.textBetween(from - 1, from) : ''
        const text      = (before && before !== ' ' && before !== '\n') ? ' ' + data.text : data.text
        editor.chain().focus().insertContent(text + ' ').run()
        // Mostrar las ÚLTIMAS palabras transcriptas, no las primeras — es lo
        // que realmente sirve ver en el panel mientras se sigue dictando.
        const tail = data.text.length > 140 ? '…' + data.text.slice(-140) : data.text
        setLastTranscript(tail)
      }
    } catch (err) {
      console.error('[transcribeChunk]', err)
      setError('Error al transcribir: ' + (err.message || 'intentá de nuevo'))
      setTimeout(() => setError(''), 4000)
    } finally {
      setTranscribing(false)
    }
  }

  function makeRecorder(stream) {
    const mr = new MediaRecorder(stream, mimeTypeRef.current ? { mimeType: mimeTypeRef.current } : {})
    mr.ondataavailable = e => { if (e.data.size > 0) chunksRef.current.push(e.data) }
    mr.onstop = async () => {
      const toTranscribe = [...chunksRef.current]
      chunksRef.current  = []
      await transcribeChunk(toTranscribe)
    }
    return mr
  }

  async function startRecording() {
    setError('')
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      streamRef.current   = stream
      mimeTypeRef.current = getSupportedMimeType()
      chunksRef.current   = []

      const mr = makeRecorder(stream)
      mediaRecorderRef.current = mr
      mr.start()
      recordingRef.current = true
      setRecording(true)
      startCountdown()
      startAudioAnalyser(stream)

      intervalRef.current = setInterval(() => {
        if (mediaRecorderRef.current?.state === 'recording') {
          mediaRecorderRef.current.stop()
          setTimeout(() => {
            if (streamRef.current && recordingRef.current) {
              const newMr = makeRecorder(streamRef.current)
              mediaRecorderRef.current = newMr
              newMr.start()
              startCountdown() // reiniciar contador en cada nuevo chunk
            }
          }, 300)
        }
      }, CHUNK_INTERVAL_MS)
    } catch (err) {
      console.error('[startRecording]', err)
      setError(err.name === 'NotAllowedError'
        ? 'Permiso de micrófono denegado. Habilitalo en el navegador.'
        : 'No se pudo acceder al micrófono: ' + err.message)
      setTimeout(() => setError(''), 5000)
    }
  }

  function stopRecording() {
    clearInterval(intervalRef.current)
    recordingRef.current = false
    if (mediaRecorderRef.current?.state === 'recording') mediaRecorderRef.current.stop()
    if (streamRef.current) { streamRef.current.getTracks().forEach(t => t.stop()); streamRef.current = null }
    setRecording(false)
    stopCountdown()
    stopAudioAnalyser()
    setLastTranscript('')
  }

  function toggleRecording() { if (recording) stopRecording(); else startRecording() }

  useEffect(() => () => { clearInterval(intervalRef.current); clearInterval(countdownRef.current); if (streamRef.current) streamRef.current.getTracks().forEach(t => t.stop()) }, [])

  return { recording, transcribing, error, toggleRecording, countdown, audioLevel, lastTranscript }
}

// ── clearDraft — exportar para compatibilidad con imports existentes ──────────
export function clearDraft(sermonId) {
  if (!sermonId) return
  localStorage.removeItem(`draft_${sermonId}`)
  localStorage.removeItem(`sermon-json-${sermonId}`) // respaldo local de "última tecla" del editor
}

// ── DraftPanel ────────────────────────────────────────────────────────────────
import { saveDraft } from '../services/sermons'

export function DraftPanel({ sermonId, initialDraft = '', onDraftChange = null, onClose }) {
  // Inicializar desde prop (viene de Supabase vía App) o fallback a localStorage
  const localKey = sermonId ? `draft_${sermonId}` : 'draft_pending'
  const [content, setContent]     = useState(() => initialDraft || localStorage.getItem(localKey) || '')
  const [minimized, setMinimized] = useState(false)
  const [saving, setSaving]       = useState(false)
  const [syncFailed, setSyncFailed] = useState(false)
  const [pos, setPos]             = useState(() => ({
    x: Math.max(20, window.innerWidth - 380),
    y: 80,
  }))
  const saveTimerRef = useRef(null)
  const dragRef = useRef({ dragging: false, startX: 0, startY: 0, origX: 0, origY: 0 })

  // Si cambia el sermón, recargar el draft
  useEffect(() => {
    setContent(initialDraft || localStorage.getItem(localKey) || '')
    setSyncFailed(false)
  }, [sermonId, initialDraft])

  function handleChange(e) {
    const val = e.target.value
    setContent(val)
    localStorage.setItem(localKey, val) // guardado local inmediato
    onDraftChange?.(val)

    // Debounce 1.5s antes de guardar en Supabase
    clearTimeout(saveTimerRef.current)
    setSaving(true)
    saveTimerRef.current = setTimeout(async () => {
      const result = await saveDraft(sermonId, val)
      setSaving(false)
      setSyncFailed(!!sermonId && !result.synced)
    }, 1500)
  }

  useEffect(() => () => clearTimeout(saveTimerRef.current), [])

  function onDragStart(e) {
    e.preventDefault()
    dragRef.current = {
      dragging: true,
      startX: e.clientX, startY: e.clientY,
      origX: pos.x, origY: pos.y,
    }
    function onMove(ev) {
      if (!dragRef.current.dragging) return
      setPos({
        x: Math.max(0, dragRef.current.origX + ev.clientX - dragRef.current.startX),
        y: Math.max(0, dragRef.current.origY + ev.clientY - dragRef.current.startY),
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

  const btnStyle = {
    background: 'none', border: 'none', cursor: 'pointer',
    color: 'var(--text-muted)', padding: '2px 5px', borderRadius: 4,
    fontSize: '0.85rem', lineHeight: 1,
    transition: 'color 0.15s, background 0.15s',
  }

  return (
    <div style={{
      position: 'fixed', left: pos.x, top: pos.y,
      zIndex: 'var(--z-floating)', width: 320,
      background: 'var(--bg-panel)', border: '1px solid var(--border)',
      borderRadius: 10, boxShadow: '0 8px 32px rgba(0,0,0,0.4)',
      display: 'flex', flexDirection: 'column',
    }}>
      {/* Header — drag zone */}
      <div
        onMouseDown={onDragStart}
        style={{
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          padding: '8px 10px',
          background: 'var(--bg-toolbar)',
          borderBottom: minimized ? 'none' : '1px solid var(--border)',
          borderRadius: minimized ? 10 : '10px 10px 0 0',
          cursor: 'grab', userSelect: 'none', flexShrink: 0,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
            <polyline points="14 2 14 8 20 8"/>
            <line x1="16" y1="13" x2="8" y2="13"/>
            <line x1="16" y1="17" x2="8" y2="17"/>
          </svg>
          <span style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--text)' }}>
            Borrador
          </span>
          <span style={{ fontSize: '0.6rem', color: saving ? 'var(--accent)' : syncFailed ? 'var(--danger-soft)' : '#4ade80', transition: 'color 0.3s' }}>
            {saving
              ? '· guardando…'
              : syncFailed
                ? '· no se sincronizó (guardado solo en este dispositivo)'
                : sermonId
                  ? '· guardado en la nube ✓'
                  : '· local (guardá el sermón primero)'}
          </span>
        </div>
        <div style={{ display: 'flex', gap: 2 }}>
          <button
            onMouseDown={e => e.stopPropagation()}
            onClick={() => setMinimized(m => !m)}
            title={minimized ? 'Expandir' : 'Minimizar'}
            style={btnStyle}
            onMouseEnter={e => { e.currentTarget.style.background = 'var(--bg-hover)'; e.currentTarget.style.color = 'var(--text)' }}
            onMouseLeave={e => { e.currentTarget.style.background = 'none'; e.currentTarget.style.color = 'var(--text-muted)' }}
          >
            {minimized ? '□' : '—'}
          </button>
          <button aria-label="Cerrar borrador"
            onMouseDown={e => e.stopPropagation()}
            onClick={onClose}
            title="Cerrar borrador"
            style={btnStyle}
            onMouseEnter={e => { e.currentTarget.style.background = 'var(--bg-hover)'; e.currentTarget.style.color = 'var(--text)' }}
            onMouseLeave={e => { e.currentTarget.style.background = 'none'; e.currentTarget.style.color = 'var(--text-muted)' }}
          >
            ✕
          </button>
        </div>
      </div>

      {/* Área de texto */}
      {!minimized && (
        <textarea
          value={content}
          onChange={handleChange}
          placeholder={`Anotá acá ideas, versículos sueltos, pensamientos...\n\nEste borrador se guarda automáticamente en la nube junto al sermón.`}
          style={{
            width: '100%',
            minHeight: 220,
            maxHeight: '60vh',
            padding: '10px 12px',
            fontSize: '0.82rem',
            background: 'var(--bg-main)',
            border: 'none',
            borderRadius: '0 0 10px 10px',
            color: 'var(--text)',
            resize: 'both',
            boxSizing: 'border-box',
            outline: 'none',
            lineHeight: 1.6,
            fontFamily: 'inherit',
          }}
        />
      )}
    </div>
  )
}

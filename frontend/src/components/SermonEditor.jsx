import { confirmDialog, notify } from '../lib/dialogs'
import { lazyComponent } from '../utils/lazyComponent'
import { exportToMarkdown } from '../utils/exportMarkdown'
import { useSermonHistory } from '../hooks/useSermonHistory'

const TemplatePicker = lazyComponent(() => import('./TemplatePicker.jsx'))
const VersionHistoryModal = lazyComponent(() => import('./VersionHistoryModal.jsx'))
import { useState, useEffect, useRef, useCallback } from 'react'
import { useEditor, EditorContent } from '@tiptap/react'
import StarterKit    from '@tiptap/starter-kit'
import Underline     from '@tiptap/extension-underline'
import { TextStyle } from '@tiptap/extension-text-style'
import { Color }     from '@tiptap/extension-color'
import Image         from '@tiptap/extension-image'
import TextAlign     from '@tiptap/extension-text-align'

import { API_URL } from '../config'

// ── Íconos ────────────────────────────────────────────────────────────────────
import {
  IconBold, IconItalic, IconUnderline as IconUnderlineSvg,
  IconOrderedList, IconH1, IconH2,
  IconBookOpen, IconUndo, IconRedo,
  IconPresent, IconOutline, IconReadMode, IconMic, IconDraft,
} from './SermonIcons.jsx'

// ── Utilidades y constantes ───────────────────────────────────────────────────
import {
  MIN_FONT, MAX_FONT, WORDS_PER_MINUTE,
  TRANSLATIONS_META, VERSE_REF_REGEX,
  SERMON_TEMPLATE, isTouchDevice,
  countWords, getVerseFromLocal,
} from './SermonUtils.js'

// ── Componentes y hooks ───────────────────────────────────────────────────────
import {
  createTabExtension, createEnterExtension,
  AlignDropdown, ColorDropdown, SermonActionsDropdown,
  CustomBulletList, CustomListItem, ListStyleDropdown,
  OutlinePanel, SaveIndicator,
  FullscreenReadMode, PresentationMode,
  useVoiceDictation, DraftPanel,
} from './SermonPanels.jsx'

// ─────────────────────────────────────────────────────────────────────────────
export default function SermonEditor({
  onReady,
  selectedVerse,
  reference,
  translation,
  onContentChange = null,
  initialContent  = null,
  saveStatus      = 'idle',
  onNew           = null,
  sermonId        = null,
  initialDraft    = '',
  flushPendingSave = null,
}) {
  // Directo del prop (no de una ref): esto corre en cada render, sin
  // persistir en ningún closure, así que no hay riesgo de quedar obsoleto.
  const saved = localStorage.getItem(sermonId ? `sermon-json-${sermonId}` : 'sermon-json-new')
  const [editorFontSize,    setEditorFontSize]    = useState(16)
  const [presentationMode,  setPresentationMode]  = useState(false)
  const [showOutline,       setShowOutline]        = useState(false)
  const [showFullscreen,    setShowFullscreen]     = useState(false)
  const [wordCount,         setWordCount]          = useState(0)
  const [showTemplates,    setShowTemplates]      = useState(false)
  const [showHistory,      setShowHistory]        = useState(false)
  const [readMode,          setReadMode]           = useState(false)
  const [tabLoading,        setTabLoading]         = useState(false)
  const [verseHint,         setVerseHint]          = useState('')
  const [docJson,           setDocJson]            = useState(null)
  const [showDraft,         setShowDraft]          = useState(false)
  const [hasDraft,          setHasDraft]           = useState(() => !!initialDraft.trim())
  const editorWrapperRef = useRef(null)
  const editorAreaRef    = useRef(null)
  const isTouch          = useRef(isTouchDevice())
  const [showScrollTop,  setShowScrollTop] = useState(false)
  const [showScrollBottom, setShowScrollBottom] = useState(false)

  // ── Panel de dictado arrastrable ────────────────────────────────────────
  // null = todavía no lo arrastraron, usa la esquina inferior derecha por
  // defecto. Una vez que lo mueven, queda en esa posición (en píxeles desde
  // arriba-izquierda) mientras dure la sesión de edición.
  const [dictPos, setDictPos] = useState(null)
  const dictDragRef = useRef({ dragging: false, offsetX: 0, offsetY: 0 })
  const dictPanelRef = useRef(null)

  function dictPointerDown(e) {
    const panel = dictPanelRef.current
    if (!panel) return
    const rect = panel.getBoundingClientRect()
    dictDragRef.current = { dragging: true, offsetX: e.clientX - rect.left, offsetY: e.clientY - rect.top }
    e.currentTarget.setPointerCapture?.(e.pointerId)
  }
  function dictPointerMove(e) {
    if (!dictDragRef.current.dragging) return
    const panel = dictPanelRef.current
    const w = panel?.offsetWidth || 260
    const h = panel?.offsetHeight || 160
    let x = e.clientX - dictDragRef.current.offsetX
    let y = e.clientY - dictDragRef.current.offsetY
    // No dejar que se arrastre fuera de la pantalla — siempre queda al
    // menos parcialmente visible y agarrable para volver a moverlo.
    x = Math.max(4, Math.min(window.innerWidth - w - 4, x))
    y = Math.max(4, Math.min(window.innerHeight - h - 4, y))
    setDictPos({ x, y })
  }
  function dictPointerUp(e) {
    dictDragRef.current.dragging = false
    e.currentTarget.releasePointerCapture?.(e.pointerId)
  }

  const translationRef = useRef(translation)
  useEffect(() => { translationRef.current = translation }, [translation])

  // El respaldo local de "última tecla" (más abajo) vive dentro del onUpdate
  // del editor, que se define UNA vez al crear el editor y no se vuelve a
  // recrear al cambiar de sermón — por eso necesita leer el sermón actual
  // vía ref, no directamente del prop, o quedaría pegado al primer sermón
  // que estaba abierto cuando se montó el componente.
  const sermonIdRef = useRef(sermonId)
  useEffect(() => { sermonIdRef.current = sermonId }, [sermonId])

  // Clave del respaldo local por sermón — nunca una sola clave global, para
  // que el contenido de un sermón no se mezcle con el de otro si se trabaja
  // offline. 'sermon-json-new' es un cajón aparte para un sermón todavía
  // sin guardar (sin id real todavía).
  const draftStorageKey = (id) => id ? `sermon-json-${id}` : 'sermon-json-new'

  // Inject pulse-rec CSS animation once
  useEffect(() => {
    const id = 'pulse-rec-style'
    if (document.getElementById(id)) return
    const style = document.createElement('style')
    style.id    = id
    style.textContent = `@keyframes pulse-rec{0%,100%{opacity:1;transform:scale(1)}50%{opacity:0.4;transform:scale(0.7)}}`
    document.head.appendChild(style)
  }, [])

  // ── Lógica de inserción de versículo ─────────────────────────────────────
  const handleVerseInsert = useCallback(async (editor) => {
    const { state } = editor
    const { from }  = state.selection
    const textBefore = state.doc.textBetween(Math.max(0, from - 80), from, '\n')
    const match      = textBefore.match(VERSE_REF_REGEX)
    if (!match) return false

    const rawRef            = match[1].trim()
    const currentTranslation = translationRef.current
    const currentMeta        = TRANSLATIONS_META[currentTranslation]
    const currentLabel       = currentMeta?.label || currentTranslation?.toUpperCase() || 'NBLA'

    setTabLoading(true)
    setVerseHint('')
    try {
      const text = await getVerseFromLocal(currentTranslation, rawRef)
      if (!text) return false
      const start = from - rawRef.length
      editor.chain().focus()
        .deleteRange({ from: start, to: from })
        .insertContent(`<blockquote>${text}<br/><strong>${rawRef} (${currentLabel})</strong></blockquote>`)
        .run()
      return true
    } catch (e) {
      console.error(e); return false
    } finally {
      setTabLoading(false)
    }
  }, [])

  // ── Extensión según dispositivo ──────────────────────────────────────────
  const VerseExtension = useCallback(() => {
    return isTouch.current
      ? createEnterExtension(handleVerseInsert)
      : createTabExtension(handleVerseInsert)
  }, [handleVerseInsert])

  // ── Editor ───────────────────────────────────────────────────────────────
  const editor = useEditor({
    extensions: [
      // bulletList y listItem: false porque los reemplazamos por
      // CustomBulletList / CustomListItem, que les agregan el atributo
      // "marker" (estilo de viñeta: punto/guion/flecha/rombo, por lista y
      // por punto) y la salida de la lista con doble Enter — StarterKit no
      // permite extender sus extensiones internas en el lugar, hay que
      // sacarlas de ahí y ponerlas aparte.
      StarterKit.configure({ underline: false, bulletList: false, listItem: false }),
      CustomBulletList,
      CustomListItem,
      Underline,
      TextStyle,
      Color,
      Image,
      TextAlign.configure({ types: ['heading', 'paragraph'] }),
      VerseExtension(),
    ],
    content: saved ? JSON.parse(saved) : SERMON_TEMPLATE,
    editorProps: {
      attributes: { 'aria-label': 'Editor del sermón' },
      transformPastedHTML(html) {
        // DOMParser crea un documento inerte: no carga imágenes ni dispara
        // handlers (a diferencia de asignar innerHTML a un <div> suelto).
        const div = new DOMParser().parseFromString(html, 'text/html').body
        div.querySelectorAll('[style]').forEach(el => {
          const cleaned = (el.getAttribute('style') || '')
            .replace(/color\s*:[^;]+;?/gi, '')
            .replace(/background(-color)?\s*:[^;]+;?/gi, '')
            .replace(/font-family\s*:[^;]+;?/gi, '')
            .replace(/font-size\s*:[^;]+;?/gi, '')
          cleaned.trim() ? el.setAttribute('style', cleaned) : el.removeAttribute('style')
        })
        return div.innerHTML
      }
    },
    onUpdate: ({ editor }) => {
      const json = editor.getJSON()
      const plainText = editor.getText()
      localStorage.setItem(draftStorageKey(sermonIdRef.current), JSON.stringify(json))
      setDocJson(json)
      setWordCount(countWords(plainText))
      const { state } = editor
      const { from }  = state.selection
      const textBefore = state.doc.textBetween(Math.max(0, from - 80), from, '\n')
      const hintMatch  = textBefore.match(VERSE_REF_REGEX)
      setVerseHint(hintMatch ? hintMatch[1].trim() : '')
      if (onContentChange) onContentChange(json, plainText)
    }
  })

  // Historial local de versiones (instantáneas automáticas + manuales)
  const history = useSermonHistory(editor, sermonId)

  useEffect(() => {
    if (editor && onReady) onReady(editor)
    if (editor) { setWordCount(countWords(editor.getText())); setDocJson(editor.getJSON()) }
  }, [editor])

  // Hook de dictado — después de useEditor para que editor exista
  const { recording, transcribing, error: dictationError, toggleRecording, countdown, audioLevel, lastTranscript } = useVoiceDictation(editor, API_URL)

  // Cargar sermón guardado — al abrir un sermón existente arranca bloqueado
  // (solo lectura). El remount por key en App.jsx (editorProps.key =
  // currentSermonId ?? 'new') ya garantiza que esta instancia del editor
  // nace con el historial de undo/redo vacío — no hace falta limpiarlo acá.
  useEffect(() => {
    if (!editor || !initialContent) return
    editor.commands.setContent(initialContent)
    setWordCount(countWords(editor.getText()))
    setDocJson(initialContent)
    setReadMode(true)
  }, [editor, initialContent])

  // El indicador de borrador refleja lo que trae el sermón al cargarlo.
  // Se resetea con cada sermón distinto (initialDraft llega async desde App/Supabase).
  useEffect(() => {
    setHasDraft(!!initialDraft?.trim())
  }, [sermonId, initialDraft])

  // Modo lectura
  useEffect(() => {
    if (!editor) return
    editor.setEditable(!readMode)
  }, [editor, readMode])

  // Si se bloquea el sermón mientras se está dictando, cortar la grabación:
  // ya no se va a insertar nada, así que seguir grabando solo confunde.
  useEffect(() => {
    if (readMode && recording) toggleRecording()
  }, [readMode])

  // Botones "ir al inicio" / "ir al final": cada uno aparece solo si hay
  // más de 120px de sermón hacia ese lado. Se recalcula al scrollear, al
  // escribir (el sermón crece sin que haya scroll) y al cambiar el tamaño
  // del área (rotar la tablet, abrir el teclado, bloquear/desbloquear).
  useEffect(() => {
    const el = editorAreaRef.current
    if (!el || !editor) return
    const update = () => {
      setShowScrollTop(el.scrollTop > 120)
      setShowScrollBottom(el.scrollHeight - el.scrollTop - el.clientHeight > 120)
    }
    update()
    el.addEventListener('scroll', update, { passive: true })
    editor.on('update', update)
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(update) : null
    if (ro) {
      ro.observe(el)
      const pm = el.querySelector('.ProseMirror')
      if (pm) ro.observe(pm)
    }
    return () => {
      el.removeEventListener('scroll', update)
      editor.off('update', update)
      ro?.disconnect()
    }
  }, [editor])

  if (!editor) return null

  const minutes         = Math.ceil(wordCount / WORDS_PER_MINUTE)
  const translationLabel = TRANSLATIONS_META[translationRef.current]?.label
    || translationRef.current?.toUpperCase() || 'NBLA'
  const keyHint = isTouch.current ? 'Enter' : 'Tab'

  // Estilo común de los botones flotantes de scroll (inicio / final)
  const scrollFabStyle = (bottom) => ({
    position: 'absolute', bottom, right: 16,
    width: 34, height: 34, borderRadius: '50%',
    background: 'var(--bg-panel)', border: '1px solid var(--border)',
    color: 'var(--text-muted)', cursor: 'pointer',
    display: 'flex', alignItems: 'center', justifyContent: 'center',
    boxShadow: '0 2px 10px rgba(0,0,0,0.3)',
    zIndex: 'var(--z-fab)', animation: 'fadeInUp 0.18s ease',
  })
  const scrollFabHoverIn = e => {
    e.currentTarget.style.background = 'var(--bg-hover)'
    e.currentTarget.style.color = 'var(--text)'
    e.currentTarget.style.borderColor = 'var(--accent)'
  }
  const scrollFabHoverOut = e => {
    e.currentTarget.style.background = 'var(--bg-panel)'
    e.currentTarget.style.color = 'var(--text-muted)'
    e.currentTarget.style.borderColor = 'var(--border)'
  }

  async function resetEditor() {
    if (!(await confirmDialog('¿Iniciar un nuevo sermón? El contenido actual seguirá guardado en Mis sermones.', { confirmLabel: 'Nuevo sermón' }))) return
    // Igual que al cambiar de sermón desde la lista: si había algo escrito
    // hace menos de 2.5s, todavía no se guardó — forzarlo antes de borrar
    // la pantalla, o se pierde sin aviso.
    await flushPendingSave?.()
    localStorage.removeItem('sermon-json-new')
    // Si ya estábamos en un sermón nuevo sin guardar, sermonId no va a
    // cambiar cuando llamemos a onNew() — el efecto que resetea el
    // contenido al cambiar de sermón no se dispara solo. Lo hacemos acá
    // explícitamente, para ese caso borde nada más (si hay un sermón real
    // cargado, dejamos que el efecto lo resuelva al cambiar sermonId).
    if (sermonId === null) {
      editor.commands.setContent(SERMON_TEMPLATE)
      setWordCount(0); setVerseHint('')
    }
    if (onNew) onNew()
  }

  function insertVerse() {
    if (!editor || !selectedVerse) { notify('Seleccioná un versículo primero'); return }
    editor.chain().focus().insertContent(
      `<blockquote>${selectedVerse.text.replace(/<[^>]*>/g, '')}<br/><strong>${reference}</strong></blockquote>`
    ).run()
  }

  // Abre el selector de plantillas; la elegida se aplica en applyTemplate().
  function loadTemplate() {
    setShowTemplates(true)
  }

  async function applyTemplate(tpl) {
    setShowTemplates(false)
    if (wordCount > 10 && !(await confirmDialog('¿Reemplazar el contenido actual con la plantilla «' + tpl.label + '»? Antes se guarda una copia en el historial de versiones.', { confirmLabel: 'Reemplazar', danger: true }))) return
    await history.snapshot('before-template')
    editor.commands.setContent(tpl.doc, { emitUpdate: true })
    setWordCount(countWords(editor.getText()))
  }

  async function restoreVersion(version) {
    await history.snapshot('before-restore')
    editor.commands.setContent(version.content, { emitUpdate: true })
    setWordCount(countWords(editor.getText()))
    setShowHistory(false)
    notify('Versión restaurada', { type: 'success' })
  }

  // Bloquear/desbloquear es un toggle simple en ambos sentidos — claro y rápido,
  // sin fricción de confirmación. La seguridad está en que arranca bloqueado
  // por defecto al abrir un sermón, no en trabar el cambio de modo.
  function toggleReadMode() {
    setReadMode(m => !m)
  }

  return (
    <>
      {presentationMode && (
        <PresentationMode content={editor.getJSON()} onClose={() => setPresentationMode(false)} />
      )}

      <div className="editor" ref={editorWrapperRef} style={{ position: 'relative' }}>

        {/* ── Toolbar ── */}
        <div className="toolbar" onTouchStart={e => e.stopPropagation()}>
          {!readMode && (<>
          <button className="tb-btn" onClick={() => editor.chain().focus().undo().run()}
            disabled={!editor.can().undo()} title="Deshacer (Ctrl+Z)">
            <IconUndo /><span className="tb-btn-label">Deshacer</span>
          </button>
          <button className="tb-btn" onClick={() => editor.chain().focus().redo().run()}
            disabled={!editor.can().redo()} title="Rehacer (Ctrl+Y)">
            <IconRedo /><span className="tb-btn-label">Rehacer</span>
          </button>

          <div className="toolbar-separator" />

          <button aria-label="Negrita (Ctrl+B)" className={`tb-btn${editor.isActive('bold') ? ' active' : ''}`}
            onClick={() => editor.chain().focus().toggleBold().run()} title="Negrita (Ctrl+B)">
            <IconBold />
          </button>
          <button aria-label="Cursiva (Ctrl+I)" className={`tb-btn${editor.isActive('italic') ? ' active' : ''}`}
            onClick={() => editor.chain().focus().toggleItalic().run()} title="Cursiva (Ctrl+I)">
            <IconItalic />
          </button>
          <button aria-label="Subrayado (Ctrl+U)" className={`tb-btn${editor.isActive('underline') ? ' active' : ''}`}
            onClick={() => editor.chain().focus().toggleUnderline().run()} title="Subrayado (Ctrl+U)">
            <IconUnderlineSvg />
          </button>

          <div className="toolbar-separator" />

          <ColorDropdown editor={editor} />

          <div className="toolbar-separator" />

          <button aria-label="Título 1" className={`tb-btn${editor.isActive('heading', { level: 1 }) ? ' active' : ''}`}
            onClick={() => editor.chain().focus().toggleHeading({ level: 1 }).run()} title="Título 1">
            <IconH1 />
          </button>
          <button aria-label="Título 2" className={`tb-btn${editor.isActive('heading', { level: 2 }) ? ' active' : ''}`}
            onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()} title="Título 2">
            <IconH2 />
          </button>
          <button aria-label="Cita / Versículo" className={`tb-btn${editor.isActive('blockquote') ? ' active' : ''}`}
            onClick={() => editor.chain().focus().toggleBlockquote().run()} title="Cita / Versículo">
            <IconBookOpen />
          </button>
          <ListStyleDropdown editor={editor} />
          <button aria-label="Lista numerada" className={`tb-btn${editor.isActive('orderedList') ? ' active' : ''}`}
            onClick={() => editor.chain().focus().toggleOrderedList().run()} title="Lista numerada">
            <IconOrderedList />
          </button>

          <AlignDropdown editor={editor} />

          <div className="toolbar-separator" />

          {/* Tamaño de fuente */}
          <button className="tb-btn" onClick={() => setEditorFontSize(s => Math.max(MIN_FONT, s - 1))} title="Reducir fuente">
            <span style={{ fontSize: 11 }}>A−</span>
          </button>
          <span style={{ fontSize: '0.7rem', color: 'var(--text-faint)', minWidth: 20, textAlign: 'center' }}>
            {editorFontSize}
          </span>
          <button className="tb-btn" onClick={() => setEditorFontSize(s => Math.min(MAX_FONT, s + 1))} title="Agrandar fuente">
            <span style={{ fontSize: 11 }}>A+</span>
          </button>

          <div className="toolbar-separator" />

          {/* Insertar versículo */}
          <button
            className={`tb-btn btn-insert-verse${!selectedVerse ? ' btn-insert-verse--disabled' : ''}`}
            onClick={insertVerse} disabled={!selectedVerse}
            title={selectedVerse ? `Insertar ${reference}` : 'Seleccioná un versículo primero'}>
            <IconBookOpen />
            <span className="tb-btn-label">
              {tabLoading ? '…' : selectedVerse ? reference : 'Versículo'}
            </span>
          </button>
          </>)}

          <div className="toolbar-separator" />

          {/* Herramientas de vista — con etiqueta visible: a diferencia del
              formato de texto, estos íconos solos no alcanzan para
              diferenciar "Leer" de "Bosquejo" de "Presentar" a simple vista. */}
          <button className={`tb-btn tb-btn--labeled${readMode ? ' active' : ''}`}
            onClick={toggleReadMode} title={readMode ? 'Sermón bloqueado · tocá para desbloquear' : 'Bloquear para predicar (modo lectura)'}>
            <IconReadMode />
            <span className="tb-btn-label">{readMode ? 'Bloqueado' : 'Leer'}</span>
          </button>

          <button className="tb-btn tb-btn--labeled" onClick={() => setShowOutline(o => !o)} title="Bosquejo">
            <IconOutline />
            <span className="tb-btn-label">Bosquejo</span>
          </button>

          <button className={`tb-btn tb-btn--labeled${showDraft ? ' active' : ''}`}
            onClick={() => setShowDraft(d => !d)} title={hasDraft ? 'Borrador del sermón (tiene contenido)' : 'Borrador del sermón'}
            style={{ position: 'relative' }}>
            <IconDraft />
            <span className="tb-btn-label">Borrador</span>
            {hasDraft && !showDraft && <span className="tb-btn-dot" />}
          </button>

          <button className="tb-btn tb-btn--labeled" onClick={() => setPresentationMode(true)} title="Modo presentación">
            <IconPresent />
            <span className="tb-btn-label">Presentar</span>
          </button>

          <button className="tb-btn tb-btn--labeled" onClick={() => setShowFullscreen(true)} title="Pantalla completa de lectura">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M8 3H5a2 2 0 0 0-2 2v3m18 0V5a2 2 0 0 0-2-2h-3m0 18h3a2 2 0 0 0 2-2v-3M3 16v3a2 2 0 0 0 2 2h3"/>
            </svg>
            <span className="tb-btn-label">Pantalla</span>
          </button>

          {!readMode && (<>
          {/* Dictado por voz — el rojo de "grabando" ahora es una clase CSS
              (.recording), no estilos inline: queda consistente con cómo se
              maneja el resto de los estados de la toolbar (.active). */}
          <button className={`tb-btn tb-btn--labeled${recording ? ' recording' : ''}`}
            onClick={toggleRecording}
            title={recording ? 'Detener dictado' : 'Dictado por voz (Groq Whisper)'}
            style={{ position: 'relative' }}>
            <IconMic recording={recording} />
            <span className="tb-btn-label">
              {transcribing ? 'Procesando…' : recording ? 'Dictando' : 'Dictado'}
            </span>
            {recording && !transcribing && (
              <span style={{ position:'absolute', top:4, right:4, width:5, height:5, borderRadius:'50%', background:'var(--danger)', animation:'pulse-rec 1s ease-in-out infinite' }} />
            )}
          </button>

          <SermonActionsDropdown onLoadTemplate={loadTemplate} onNew={resetEditor} onHistory={() => setShowHistory(true)} onExportMarkdown={() => exportToMarkdown(editor)} />

          {/* Panel flotante de dictado */}
          {(recording || transcribing) && (
            <div ref={dictPanelRef} style={{
              position: 'fixed',
              ...(dictPos ? { top: dictPos.y, left: dictPos.x } : { bottom: 24, right: 24 }),
              zIndex: 'var(--z-panel)',
              background: 'var(--bg-panel, #1a1a2e)',
              border: '1px solid rgba(239,68,68,0.35)',
              borderRadius: 12,
              boxShadow: '0 8px 32px rgba(0,0,0,0.5), 0 0 0 1px rgba(239,68,68,0.1)',
              padding: '12px 16px',
              minWidth: 240, maxWidth: 320,
              display: 'flex', flexDirection: 'column', gap: 10,
            }}>
              {/* Header — arrastrar desde acá para reubicar el panel */}
              <div
                onPointerDown={dictPointerDown}
                onPointerMove={dictPointerMove}
                onPointerUp={dictPointerUp}
                onPointerCancel={dictPointerUp}
                title="Arrastrar para mover"
                style={{
                  display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                  cursor: 'grab', touchAction: 'none', margin: '-2px -2px 0',
                  padding: '2px 2px',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span style={{ fontSize: '10px', color: 'var(--text-faint, #64748b)', letterSpacing: '1px' }}>⠿</span>
                  <span style={{ width: 8, height: 8, borderRadius: '50%', background: transcribing ? '#f97316' : 'var(--danger)', display: 'inline-block', animation: 'pulse-rec 1s ease-in-out infinite', flexShrink: 0 }} />
                  <span style={{ fontSize: '11px', fontWeight: 700, color: transcribing ? '#f97316' : 'var(--danger)', letterSpacing: '0.05em' }}>
                    {transcribing ? 'PROCESANDO…' : 'DICTANDO'}
                  </span>
                </div>
                <span style={{ fontSize: '11px', fontWeight: 700, fontFamily: 'monospace', color: countdown <= 5 ? 'var(--danger)' : countdown <= 10 ? '#f97316' : '#94a3b8', transition: 'color 0.3s' }}>
                  {transcribing ? '…' : `${countdown}s`}
                </span>
              </div>

              {/* Visualizador de nivel de audio */}
              {recording && !transcribing && (
                <div style={{ display: 'flex', alignItems: 'flex-end', gap: 2, height: 28 }}>
                  {Array.from({ length: 20 }).map((_, i) => {
                    const threshold = (i / 20) * 100
                    const active    = audioLevel > threshold
                    return (
                      <div key={i} style={{
                        flex: 1,
                        height: `${30 + i * 3.5}%`,
                        borderRadius: 2,
                        background: active
                          ? (audioLevel > 70 ? 'var(--danger)' : audioLevel > 40 ? '#f97316' : '#22c55e')
                          : 'rgba(255,255,255,0.08)',
                        transition: 'background 0.08s',
                      }} />
                    )
                  })}
                </div>
              )}

              {/* Último texto transcripto */}
              {lastTranscript && (
                <div style={{
                  fontSize: '11px', color: 'var(--text-muted)', fontStyle: 'italic',
                  lineHeight: 1.5, borderTop: '1px solid rgba(255,255,255,0.07)',
                  paddingTop: 8,
                }}>
                  <span style={{ opacity: 0.5, fontSize: '9px', display: 'block', marginBottom: 2 }}>último fragmento</span>
                  "{lastTranscript}"
                </div>
              )}

              {/* Botón detener */}
              <button onClick={toggleRecording} style={{
                padding: '5px 0', borderRadius: 6, border: '1px solid rgba(239,68,68,0.4)',
                background: 'rgba(239,68,68,0.1)', color: 'var(--danger)',
                fontSize: '11px', fontWeight: 700, cursor: 'pointer',
                letterSpacing: '0.04em', transition: 'background 0.15s',
              }}>
                ■ DETENER
              </button>
            </div>
          )}

          {dictationError && (
            <div style={{
              position:'absolute', top:'100%', left:0, right:0, zIndex:'var(--z-dropdown)',
              background:'rgba(239,68,68,0.12)', borderBottom:'1px solid rgba(239,68,68,0.3)',
              padding:'5px 12px', fontSize:'11px', color:'var(--danger-soft)',
            }}>
              {dictationError}
            </div>
          )}
          </>)}

          {/* Info */}
          <div style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: 10, paddingRight: 4, position: 'relative' }}>
            <SaveIndicator status={saveStatus} />
            <span style={{ fontSize: '0.7rem', color: 'var(--text-faint)' }}>
              {wordCount} palabras · ~{minutes} min
            </span>
            {verseHint && (
              // Flota por encima en vez de ser un elemento más de la fila:
              // que aparezca/desaparezca en cada tecla no debe cambiar el
              // ancho de este grupo ni empujar el flex-wrap de la toolbar
              // (eso era lo que movía toda la pantalla del sermón).
              <span style={{
                position: 'absolute', top: '100%', right: 0, marginTop: 3,
                fontSize: '0.7rem', color: 'var(--accent)', fontStyle: 'italic',
                whiteSpace: 'nowrap', background: 'var(--bg-toolbar)',
                border: '1px solid var(--border)', borderRadius: 5,
                padding: '2px 7px', zIndex: 'var(--z-dropdown)',
              }}>
                {keyHint} → insertar {verseHint}
              </span>
            )}
          </div>
        </div>

        {/* ── Bosquejo flotante ── */}
        {showOutline && (
          <OutlinePanel doc={docJson} editor={editor} locked={readMode} onClose={() => setShowOutline(false)} />
        )}

        {/* ── Borrador flotante ── */}
        {showDraft && (
          <DraftPanel
            sermonId={sermonId}
            initialDraft={initialDraft}
            onDraftChange={(text) => setHasDraft(!!text.trim())}
            onClose={() => setShowDraft(false)}
          />
        )}

        {/* ── Área de escritura ── */}
        <div
          className="editor-area"
          ref={editorAreaRef}
          style={{
            fontSize: editorFontSize,
            ...(readMode ? {
              boxShadow: 'inset 0 0 0 2px rgba(34,197,94,0.35)',
            } : {}),
          }}
        >
          {readMode && (
            <div style={{
              position: 'sticky', top: 0, zIndex: 'var(--z-toolbar)',
              display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10,
              padding: '6px 0',
              background: 'rgba(34,197,94,0.12)',
              borderBottom: '1px solid rgba(34,197,94,0.3)',
            }}>
              <span style={{
                display: 'flex', alignItems: 'center', gap: 6,
                color: '#22c55e', fontSize: '0.68rem', fontWeight: 700, letterSpacing: '0.04em',
              }}>
                <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>
                </svg>
                SERMÓN BLOQUEADO · SOLO LECTURA
              </span>
              <button
                onClick={toggleReadMode}
                title="Desbloquear para editar"
                style={{
                  display: 'flex', alignItems: 'center', gap: 5,
                  padding: '3px 10px',
                  borderRadius: 20,
                  border: '1px solid rgba(34,197,94,0.5)',
                  background: 'rgba(34,197,94,0.18)',
                  color: '#22c55e',
                  fontSize: '0.68rem', fontWeight: 700, letterSpacing: '0.02em',
                  cursor: 'pointer',
                }}
              >
                <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 9.9-3.5"/>
                </svg>
                Editar sermón
              </button>
            </div>
          )}
          <EditorContent editor={editor} />
        </div>

        {/* ── Botones flotantes ir al inicio / ir al final ──
            Orden de arriba hacia abajo: inicio, final, y recién abajo el "?"
            (help-fab, fijo a 18px del borde). Cada uno tiene su lugar fijo
            (98 y 56) para que no "salten" cuando el otro aparece o desaparece. */}
        {showScrollTop && (
          <button
            onClick={() => editorAreaRef.current?.scrollTo({ top: 0, behavior: 'smooth' })}
            title="Ir al inicio del sermón"
            aria-label="Ir al inicio del sermón"
            style={scrollFabStyle(98)}
            onMouseEnter={scrollFabHoverIn}
            onMouseLeave={scrollFabHoverOut}
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="18 15 12 9 6 15"/>
            </svg>
          </button>
        )}

        {showScrollBottom && (
          <button
            onClick={() => {
              const el = editorAreaRef.current
              if (el) el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' })
            }}
            title="Ir al final del sermón"
            aria-label="Ir al final del sermón"
            style={scrollFabStyle(56)}
            onMouseEnter={scrollFabHoverIn}
            onMouseLeave={scrollFabHoverOut}
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="6 9 12 15 18 9"/>
            </svg>
          </button>
        )}

      </div>

      {/* ── Modo lectura pantalla completa ── */}
      {showTemplates && <TemplatePicker onPick={applyTemplate} onClose={() => setShowTemplates(false)} />}
      {showHistory && (
        <VersionHistoryModal
          sermonKey={sermonId || 'new'}
          onSaveNow={() => history.snapshot('manual', { force: true })}
          onRestore={restoreVersion}
          onClose={() => setShowHistory(false)}
        />
      )}
      {showFullscreen && (
        <FullscreenReadMode editor={editor} docJson={docJson} sermonKey={sermonId || 'new'} onClose={() => setShowFullscreen(false)} />
      )}
    </>
  )
}

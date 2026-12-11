import { useState, useEffect, useCallback, useRef } from 'react'
import { useRegisterSW } from 'virtual:pwa-register/react'
import { useOnlineStatus } from './hooks/useOnlineStatus'
import { useInstallPrompt } from './hooks/useInstallPrompt'
import InstallBanner from './components/InstallBanner'
import { descartadoRecientemente } from './utils/installPrompt'
import { syncPendingSaves } from './services/sermons'
import { countPendingSaves } from './lib/db'
import SermonEditor from './components/SermonEditor'
import { SERMON_TEMPLATE } from './components/SermonUtils.js'
import BiblePanel from './components/BiblePanel'
import { getDocList, DOC_HISTORY } from './services/confessions'
import ToolsPanel from './components/ToolsPanel'
import AuthScreen from './components/AuthScreen'
import { clearDraft } from './components/SermonPanels'
import { useAuth } from './context/AuthContext'
import { useSermonAutoSave } from './hooks/useSermonAutoSave'
import { useThemeTransition } from './hooks/useThemeTransition'
import { loadSermon, loadLastSermon } from './services/sermons'
import { supabase } from './lib/supabase'
import { BOOKS } from './data/books'
import './styles/app.css'
import { lazyComponent } from './utils/lazyComponent'
import { notify } from './lib/dialogs'
import { clearReadMarks } from './lib/readMarks'

// ── NUEVO: donaciones ─────────────────────────────────────────────────────────
import { useDonationPrompt } from './hooks/useDonationPrompt'
// ── NUEVO: comparación de traducciones ────────────────────────────────────────
// ── NUEVO: precache explícito de Biblias para uso offline ─────────────────────
import { ensureBiblesCached } from './offline/ensureBiblesCached'

// Pantallas y modales secundarios: se descargan al usarse (tldraw, por ejemplo,
// solo carga al abrir el lienzo exegético).
const OnboardingScreen = lazyComponent(() => import('./components/OnboardingScreen'))
const ExegesisCanvas = lazyComponent(() => import('./components/ExegesisCanvas'))
const HelpModal = lazyComponent(() => import('./components/HelpModal'))
const SermonList = lazyComponent(() => import('./components/SermonList'))
const DonationPrompt = lazyComponent(() => import('./components/DonationPrompt'))
const VerseComparisonModal = lazyComponent(() => import('./components/VerseComparisonModal'))
const ConfessionReader = lazyComponent(() => import('./components/ConfessionReader'))

const IconFolders = () => (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/>
  </svg>
)
const IconBook = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/>
  </svg>
)
const IconEdit = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/>
    <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>
  </svg>
)
const IconTools = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/>
  </svg>
)
const IconList = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <line x1="8" y1="6" x2="21" y2="6"/><line x1="8" y1="12" x2="21" y2="12"/><line x1="8" y1="18" x2="21" y2="18"/>
    <line x1="3" y1="6" x2="3.01" y2="6"/><line x1="3" y1="12" x2="3.01" y2="12"/><line x1="3" y1="18" x2="3.01" y2="18"/>
  </svg>
)
const IconSun = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="12" cy="12" r="5"/>
    <line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/>
    <line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/>
    <line x1="1" y1="12" x2="3" y2="12"/><line x1="21" y1="12" x2="23" y2="12"/>
    <line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/>
  </svg>
)
const IconMoon = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/>
  </svg>
)

function getDeviceType(w) {
  if (w < 768)  return 'mobile'
  if (w < 1024) return 'tablet'
  return 'desktop'
}

function extractTitle(doc) {
  const h1 = doc?.content?.find(n => n.type === 'heading' && n.attrs?.level === 1)
  if (!h1) return 'Sin título'
  const text = h1.content?.map(n => n.text || '').join('') || ''
  return text.trim() || 'Sin título'
}

const SAVE_LABELS = {
  idle:    null,
  pending: { text: 'Sin guardar',                        color: 'var(--text-faint)' },
  saving:  { text: 'Guardando...',                       color: 'var(--text-muted)' },
  saved:   { text: 'Guardado ✓',                         color: '#4ade80' },
  queued:  { text: 'Guardado local · sin sincronizar',   color: '#f59e0b' },
  error:   { text: 'Error al guardar',                   color: '#f87171' },
}

function SaveIndicator({ status }) {
  const label = SAVE_LABELS[status]
  if (!label) return null
  return (
    <span style={{ fontSize: '0.72rem', color: label.color, transition: 'color 0.3s' }}>
      {label.text}
    </span>
  )
}

// Altura de un toast — debe coincidir con --offline-bar-height (usada para
// correr hacia abajo header/toolbar cuando la barra offline está visible).
const TOAST_HEIGHT = 36

const TOAST_VARIANTS = {
  critical: { background: '#f97316', shadowColor: 'rgba(249,115,22,0.4)', zIndex: 'var(--z-toast-critical)' },
  success:  { background: '#22c55e', shadowColor: 'rgba(34,197,94,0.4)', zIndex: 'var(--z-toast)' },
}

/**
 * Banner fijo arriba de la pantalla. Antes había tres bloques de JSX casi
 * idénticos (barra offline, sync exitoso, Biblias cacheadas) copiados a
 * mano — cada uno con su propio position/zIndex/padding repetidos, lo que
 * hacía fácil que se desincronizaran (como pasó con el z-index de la barra
 * offline tapando el lector de pantalla completa). Ahora es un solo lugar.
 *
 * topOffset se calcula afuera (en renderOverlays) para poder apilar varios
 * toasts verdes uno debajo del otro si llegan a coincidir en el tiempo, en
 * vez de superponerse.
 */
function Toast({ variant = 'success', topOffset = 0, children }) {
  const v = TOAST_VARIANTS[variant]
  return (
    <div style={{
      position: 'fixed', top: topOffset, left: 0, right: 0, zIndex: v.zIndex,
      background: v.background, color: '#fff',
      padding: '6px 16px', fontSize: '0.75rem', fontWeight: 600,
      display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,
      boxShadow: `0 2px 8px ${v.shadowColor}`,
      transition: 'top 0.2s ease, opacity 0.3s',
    }}>
      {children}
    </div>
  )
}

function SermonsButton({ onClick, compact = false }) {
  return (
    <button
      onClick={onClick}
      title="Mis sermones"
      style={{
        display: 'flex', alignItems: 'center', gap: compact ? 0 : 6,
        height: 30, padding: compact ? '0 8px' : '0 10px',
        background: 'var(--btn-bg)', border: '1px solid var(--btn-border)',
        borderRadius: 6, color: 'var(--text-muted)',
        cursor: 'pointer', fontSize: '0.78rem', fontWeight: 500,
        transition: 'all 0.15s', flexShrink: 0,
      }}
    >
      <IconFolders />
      {!compact && <span>Mis sermones</span>}
    </button>
  )
}

const CONFESSION_DOCS = getDocList() // lista fija (5 documentos) — se computa una sola vez, no depende de estado

function ConfessionsSideList({ onOpen }) {
  const [infoDoc, setInfoDoc] = useState(null) // slug del documento cuya reseña histórica se está mostrando, o null

  return (
    <>
      <p style={{ fontSize: '0.72rem', color: 'var(--text-muted)', margin: '0 0 12px' }}>
        Documentos históricos de la tradición reformada — subordinados a la Escritura, no tienen su autoridad.
      </p>
      {CONFESSION_DOCS.map(d => (
        <div key={d.slug} style={{ display: 'flex', alignItems: 'stretch', gap: 4, marginBottom: 6 }}>
          <button className="confessions-doc-btn" style={{ margin: 0, flex: 1 }} onClick={() => onOpen(d.slug)}>
            📖 {d.name}
          </button>
          <button aria-label={`Sobre este documento: ${d.name}`}
            onClick={() => setInfoDoc(d.slug)}
            title={`Sobre este documento: ${d.name}`}
            style={{
              width: 30, flexShrink: 0, borderRadius: 6, border: '1px solid var(--border)',
              background: 'var(--btn-bg)', color: 'var(--text-muted)', cursor: 'pointer',
              fontSize: '0.75rem', fontWeight: 700, fontStyle: 'italic', fontFamily: 'var(--font-serif)',
            }}
          >i</button>
        </div>
      ))}

      {infoDoc && (
        <div
          onClick={() => setInfoDoc(null)}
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
                {CONFESSION_DOCS.find(d => d.slug === infoDoc)?.name}
              </h3>
              <button aria-label="Cerrar"
                onClick={() => setInfoDoc(null)}
                style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-faint)', fontSize: 16 }}
              >✕</button>
            </div>
            <p style={{ fontSize: '0.82rem', color: 'var(--text-main)', lineHeight: 1.6, whiteSpace: 'pre-line', margin: 0 }}>
              {DOC_HISTORY[infoDoc]}
            </p>
          </div>
        </div>
      )}
    </>
  )
}

export default function App() {
  const { user, loading: authLoading } = useAuth()

  const { saveStatus, currentSermonId, setCurrentSermonId, triggerSave, markSynced, flushPendingSave, markReady } =
    useSermonAutoSave(user?.id)
  const saveStatusRef = useRef(saveStatus)
  saveStatusRef.current = saveStatus

  // ── Estado de conexión ────────────────────────────────────────────────────
  const online = useOnlineStatus()
  const [pendingCount, setPendingCount] = useState(0)
  const [syncing, setSyncing] = useState(false)

  useEffect(() => {
    countPendingSaves().then(setPendingCount)
  }, [online])

  useEffect(() => {
    if (!online) return
    async function sync() {
      const count = await countPendingSaves()
      if (count === 0) return
      setSyncing(true)
      const { synced } = await syncPendingSaves()
      setSyncing(false)
      setPendingCount(0)
      if (synced > 0) {
        // Si el sermón que tenés abierto estaba en estado "guardado local ·
        // sin sincronizar", esto lo pasa a "Guardado ✓" — sin esto, el aviso
        // quedaría pegado en pantalla indefinidamente después de reconectar.
        if (saveStatusRef.current === 'queued') markSynced()
        notify(`✅ ${synced} sermón${synced > 1 ? 'es' : ''} sincronizado${synced > 1 ? 's' : ''}`, { type: 'success' })
      }
    }
    sync()
  }, [online])

  // ── Service Worker: registro real + precache explícito de Biblias ─────────
  // useRegisterSW estaba importado pero nunca invocado — por eso el SW nunca
  // se instalaba y la app fallaba completamente offline (sin app shell, sin
  // Biblias, sin editor). Esto lo activa y además fuerza la descarga de las
  // 5 traducciones apenas hay conexión, en vez de esperar a que el usuario
  // abra cada una por casualidad.
  useRegisterSW({
    immediate: true,
    onRegisteredSW(swUrl, registration) {
      if (online) {
        ensureBiblesCached((done, total) => {
          if (done === total) {
            notify('📖 Biblias listas para usar sin conexión', { type: 'success' })
          }
        })
      }
    },
  })

  // Con skipWaiting+clientsClaim (vite.config.js), el SW nuevo toma control de una
  // pestaña que sigue con el JS del build anterior. Recargar al instante pisaría una
  // edición en curso, así que se recarga recién cuando es seguro (sin tipeo en los
  // últimos 10 s y sin guardados pendientes); mientras tanto un aviso permite
  // actualizar ya. En la primera instalación (sin SW previo) no hace falta recargar.
  useEffect(() => {
    if (!('serviceWorker' in navigator)) return
    const hadController = !!navigator.serviceWorker.controller
    let lastInput = Date.now()
    let pending = false
    let timer = null
    const onInput = () => { lastInput = Date.now() }
    const reload = () => window.location.reload()
    const isSafe = async () =>
      Date.now() - lastInput > 10000 &&
      (await Promise.resolve(countPendingSaves()).catch(() => 0)) === 0
    const tryReload = async () => { if (await isSafe()) reload() }
    const onControllerChange = async () => {
      if (!hadController || pending) return
      pending = true
      if (await isSafe()) return reload()
      notify('Hay una versión nueva de Púlpito Digital. Se aplica en cuanto termines de escribir.', {
        duration: 0,
        action: { label: 'Actualizar ahora', onClick: reload },
      })
      timer = setInterval(tryReload, 5000)
    }
    const onVisibility = () => { if (pending && document.visibilityState === 'hidden') tryReload() }
    window.addEventListener('keydown', onInput, true)
    window.addEventListener('input', onInput, true)
    document.addEventListener('visibilitychange', onVisibility)
    navigator.serviceWorker.addEventListener('controllerchange', onControllerChange)
    return () => {
      window.removeEventListener('keydown', onInput, true)
      window.removeEventListener('input', onInput, true)
      document.removeEventListener('visibilitychange', onVisibility)
      navigator.serviceWorker.removeEventListener('controllerchange', onControllerChange)
      clearInterval(timer)
    }
  }, [])

  // ── Prompt de instalación ─────────────────────────────────────────────────
  const { canInstall, install } = useInstallPrompt()
  const [showInstallBanner, setShowInstallBanner] = useState(false)

  useEffect(() => {
    if (canInstall) {
      const timer = setTimeout(() => setShowInstallBanner(true), 30000)
      return () => clearTimeout(timer)
    }
  }, [canInstall])

  const INSTALL_DISMISS_KEY = 'pd-install-dismissed'
  const [installDismissed, setInstallDismissed] = useState(() => {
    try { return descartadoRecientemente(localStorage.getItem(INSTALL_DISMISS_KEY)) } catch { return false }
  })

  async function handleInstall() {
    setShowInstallBanner(false)
    const accepted = await install()
    if (accepted) notify('✅ Púlpito Digital instalada', { type: 'success' })
  }

  function dismissInstall() {
    setShowInstallBanner(false)
    setInstallDismissed(true)
    try { localStorage.setItem(INSTALL_DISMISS_KEY, String(Date.now())) } catch { /* sin almacenamiento */ }
  }

  const [book, setBook]               = useState(BOOKS[42])
  const [chapter, setChapter]         = useState(1)
  const [translation, setTranslation] = useState(
    () => localStorage.getItem('preferred-translation') || 'nbla'
  )
  const [selectedVerse, setSelectedVerse] = useState(null)
  const [editor, setEditor]           = useState(null)
  const [showCanvas, setShowCanvas]     = useState(false)
  const [showComparison, setShowComparison]   = useState(false)
  const [confessionReaderDoc, setConfessionReaderDoc] = useState(null) // slug del documento a abrir, o null si está cerrado
  const [confessionsOpen, setConfessionsOpen] = useState(false) // pestaña lateral "Confesiones" (desktop/tablet)
  const [selectedVerses, setSelectedVerses]   = useState([])
  const [verseForCanvas, setVerseForCanvas] = useState(null)
  const [toolsOpen, setToolsOpen]     = useState(false)
  const [darkMode, setDarkMode]       = useState(() => {
    try { return localStorage.getItem('pd:theme') !== 'light' } catch { return true }
  })
  const toggleTheme = useThemeTransition(setDarkMode)
  const [showHelp, setShowHelp]       = useState(false)
  const [showSermonList, setShowSermonList] = useState(false)
  const [editorInitialContent, setEditorInitialContent] = useState(null)
  const [editorInitialDraft,   setEditorInitialDraft]   = useState('')
  const [onboardingDone, setOnboardingDone] = useState(null)

  const [deviceType, setDeviceType] = useState(() => getDeviceType(window.innerWidth))
  const [mobileTab, setMobileTab]   = useState(
    () => sessionStorage.getItem('mobile-tab') || 'bible'
  )
  const [showBooksModal, setShowBooksModal] = useState(false)

  const isMobile      = deviceType === 'mobile'
  const isTablet      = deviceType === 'tablet'
  const isTouchDevice = isMobile || isTablet

  // ── Swipe para mobile ─────────────────────────────────────────────────────
  const MOBILE_TABS = ['books', 'bible', 'editor', 'tools']
  const touchStart  = useRef({ x: 0, y: 0 })

  function handleTouchStart(e) {
    if (e.touches.length !== 1) return
    touchStart.current = { x: e.touches[0].clientX, y: e.touches[0].clientY }
  }

  function handleTouchEnd(e) {
    if (e.changedTouches.length !== 1) return
    const dx = e.changedTouches[0].clientX - touchStart.current.x
    const dy = e.changedTouches[0].clientY - touchStart.current.y
    // Umbral alto + filtro vertical muy estricto: el movimiento horizontal
    // debe ser al menos 3x el vertical para considerarse swipe intencional
    if (Math.abs(dx) < 200 || Math.abs(dy) > Math.abs(dx) * 0.35) return
    const idx = MOBILE_TABS.indexOf(mobileTab)
    if (dx < 0 && idx < MOBILE_TABS.length - 1) setMobileTab(MOBILE_TABS[idx + 1])
    if (dx > 0 && idx > 0) setMobileTab(MOBILE_TABS[idx - 1])
  }

  // ── NUEVO: prompt de donación cada 60 días ────────────────────────────────
  const { showPrompt, setShowPrompt, markAsDonated } = useDonationPrompt(user?.id)

  // Verificar si el usuario completó el onboarding
  useEffect(() => {
    if (!user) { setOnboardingDone(null); return }

    // Verificar caché local primero
    const cachedKey = `onboarding-${user.id}`
    const cached = localStorage.getItem(cachedKey)
    if (cached === 'true') { setOnboardingDone(true); return }

    // Si no hay internet, asumir que completó el onboarding si tiene caché de usuario
    if (!navigator.onLine) {
      setOnboardingDone(cached === 'true' ? true : false)
      return
    }

    supabase
      .from('profiles')
      .select('onboarding_completo')
      .eq('id', user.id)
      .maybeSingle()
      .then(({ data }) => {
        const done = data?.onboarding_completo === true
        setOnboardingDone(done)
        if (done) localStorage.setItem(cachedKey, 'true')
      })
      .catch(() => {
        // Error de red — usar caché o asumir completado si hay usuario cacheado
        setOnboardingDone(cached === 'true' ? true : false)
      })
  }, [user])

  useEffect(() => {
    document.body.classList.toggle('light-mode', !darkMode)
    try { localStorage.setItem('pd:theme', darkMode ? 'dark' : 'light') } catch { /* sin storage */ }
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', darkMode ? '#0d1117' : '#d6cfbf')
  }, [darkMode])

  // deviceType se determina UNA SOLA VEZ al montar — no cambia en rotación.
  // Un celular sigue siendo celular aunque esté horizontal.

  useEffect(() => {
    if (!isTablet) setShowBooksModal(false)
  }, [isTablet])

  useEffect(() => {
    localStorage.setItem('preferred-translation', translation)
  }, [translation])

  useEffect(() => {
    sessionStorage.setItem('mobile-tab', mobileTab)
  }, [mobileTab])

  const handleEditorChange = useCallback((json, plainText) => {
    const title = extractTitle(json)
    triggerSave(json, title, plainText)
  }, [triggerSave])

  // ── Cargar el último sermón al iniciar sesión ─────────────────────────────
  useEffect(() => {
    if (!user?.id) return
    loadLastSermon(user.id).then(sermon => {
      if (!sermon) {
        // Usuario sin sermones todavía: no hay nada que cargar, pero el
        // autosave tiene que quedar habilitado igual para el primero que
        // escriba — si no, queda bloqueado para siempre en esa cuenta.
        markReady()
        return
      }
      setCurrentSermonId(sermon.id)
      setEditorInitialContent(sermon.content)
      setEditorInitialDraft(sermon.draft || '')
    })
  }, [user?.id, markReady])

  const handleLoadSermon = useCallback(async (sermonId) => {
    try {
      // Si había cambios sin guardar del sermón que se está por abandonar,
      // guardarlos YA — si no, el reemplazo de contenido más abajo cancela
      // el debounce pendiente sin haber llegado a guardarlos nunca.
      await flushPendingSave()
      const sermon = await loadSermon(sermonId)
      setCurrentSermonId(sermon.id)
      setEditorInitialContent(sermon.content)
      setEditorInitialDraft(sermon.draft || '')
      setShowSermonList(false)
    } catch (err) {
      console.error('Error cargando sermón:', err)
    }
  }, [setCurrentSermonId, flushPendingSave])

  const handleNewSermon = useCallback(async () => {
    // Mismo motivo que en handleLoadSermon: no perder lo que estaba a mitad
    // de guardarse del sermón que se está abandonando.
    await flushPendingSave()
    // Si currentSermonId ya era null, el cambio de sermonId más abajo no es
    // un cambio real — el efecto de SermonEditor que resetea el contenido al
    // cambiar de sermón no se va a disparar solo. Lo hacemos a mano acá,
    // únicamente para ese caso borde (ej: tocar "+ Nuevo sermón" estando ya
    // en un sermón nuevo sin guardar, para descartarlo y empezar de cero).
    // Cuando sí hay un cambio real de sermón, dejamos que el efecto lo
    // resuelva — llamarlo también acá pisaría el respaldo local del sermón
    // que se está abandonando, porque en este mismo tick sermonIdRef adentro
    // de SermonEditor todavía apunta al sermón viejo.
    const alreadyOnNewDraft = currentSermonId === null
    setCurrentSermonId(null)
    setEditorInitialContent(null)
    setEditorInitialDraft('')
    setShowSermonList(false)
    localStorage.removeItem('sermon-json-new')
    if (alreadyOnNewDraft && editor) {
      editor.commands.setContent(SERMON_TEMPLATE)
    }
  }, [editor, currentSermonId, setCurrentSermonId, flushPendingSave])

  const handleLogout = () => { clearReadMarks(); return supabase.auth.signOut() }

  const handleNavigateVerse = useCallback((usfm, chapter, verse, text) => {
    const bookData = BOOKS.find(b => b.usfm === usfm)
    if (!bookData) return
    setBook(bookData)
    setChapter(parseInt(chapter))
    setSelectedVerse({ verse: parseInt(verse), text: text || '' })
    if (isMobile) setMobileTab('bible')
  }, [isMobile])

  const handleNewSermonBtn = useCallback(() => {
    setCurrentSermonId(null)
    setEditorInitialContent(null)
    setEditorInitialDraft('')
  }, [setCurrentSermonId])

  const [sidebarW, setSidebarW]       = useState(220)
  const [sidebarOpen, setSidebarOpen] = useState(
    () => localStorage.getItem('sidebar-open') !== 'false'
  )
  const toggleSidebar = () => {
    const next = !sidebarOpen
    setSidebarOpen(next)
    localStorage.setItem('sidebar-open', next)
  }
  const [bibleW, setBibleW]     = useState(350)

  const startDrag = (setter) => (e) => {
    e.preventDefault()
    let lastX = e.clientX
    const SENSITIVITY = 0.5
    const onMove = (ev) => {
      const delta = (ev.clientX - lastX) * SENSITIVITY
      lastX = ev.clientX
      setter(prev => Math.max(180, prev + delta))
    }
    const onUp = () => {
      window.removeEventListener('mousemove', onMove)
      window.removeEventListener('mouseup', onUp)
    }
    window.addEventListener('mousemove', onMove)
    window.addEventListener('mouseup', onUp)
  }

  const handleInsertImage = (url) => {
    if (!editor) return
    editor.chain().focus().setImage({ src: url }).run()
  }

  const reference = selectedVerse ? `${book.name} ${chapter}:${selectedVerse.verse}` : ''
  const verseText = selectedVerse
    ? `${book.name} ${chapter}:${selectedVerse.verse} - ${selectedVerse.text}`
    : null

  const handleOpenCanvas = () => {
    if (!verseText) return notify('Seleccioná un versículo primero')
    setVerseForCanvas(verseText)
    setShowCanvas(true)
  }

  const handleRunExegesis = (refLabel, text) => {
    setVerseForCanvas(`${refLabel} - ${text}`)
    setShowCanvas(true)
  }

  const handleSelectVerse = (v) => {
    setSelectedVerse(v)
  }

  const handleSelectBook = (b) => {
    setBook(b); setChapter(1); setSelectedVerse(null)
    if (isMobile) setMobileTab('bible')
    if (isTablet) setShowBooksModal(false)
  }

  if (authLoading || (user && onboardingDone === null)) {
    return (
      <div style={{
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        height: '100vh', background: 'var(--bg-main)', color: 'var(--text-muted)',
        fontSize: '0.85rem',
      }}>
        Cargando...
      </div>
    )
  }

  if (!user) return <AuthScreen />

  if (!onboardingDone) {
    return (
      <OnboardingScreen
        user={user}
        onComplete={() => {
          if (user?.id) localStorage.setItem(`onboarding-${user.id}`, 'true')
          setOnboardingDone(true)
        }}
      />
    )
  }

  const editorProps = {
    // clearHistory() no existe en la versión de @tiptap/extension-history
    // instalada (no es un comando estándar de Tiptap), así que la única
    // forma confiable de que el historial de undo/redo no cruce entre
    // sermones es destruir y recrear el editor entero por sermón.
    key: currentSermonId ?? 'new',
    onReady: setEditor,
    selectedVerse,
    reference,
    translation,
    onContentChange: handleEditorChange,
    initialContent: editorInitialContent,
    initialDraft: editorInitialDraft,
    saveStatus,
    onNew: handleNewSermonBtn,
    sermonId: currentSermonId,
    flushPendingSave,
  }

  const renderHelpFAB = () => (
    <button aria-label="Ayuda"
      className="help-fab"
      onClick={() => setShowHelp(true)}
      title="Ayuda"
      style={{
        bottom: isMobile ? 'calc(56px + env(safe-area-inset-bottom,0px) + 14px)' : '18px',
        right: (!isMobile && toolsOpen) ? 'calc(var(--tools-width) + 14px)' : '18px',
        transition: 'right 0.28s cubic-bezier(0.4, 0, 0.2, 1)',
      }}
    >?</button>
  )

  const renderOverlays = () => {
    return (
    <>
      {/* ── Barra offline ── */}
      {!online && (
        <Toast variant="critical" topOffset={0}>
          <span>📡</span>
          Sin conexión — los cambios se guardan localmente
          {pendingCount > 0 && (
            <span style={{
              background: 'rgba(0,0,0,0.2)', borderRadius: 10,
              padding: '1px 8px', fontSize: '0.68rem',
            }}>
              {pendingCount} pendiente{pendingCount !== 1 ? 's' : ''}
            </span>
          )}
        </Toast>
      )}

      {renderHelpFAB()}
      {canInstall && showInstallBanner && !installDismissed && (
        <InstallBanner onInstall={handleInstall} onDismiss={dismissInstall} isMobile={isMobile} />
      )}
      {showCanvas && (
        <ExegesisCanvas
          verse={verseForCanvas}
          onClose={() => setShowCanvas(false)}
          onSave={handleInsertImage}
          isMobile={isMobile}
          translation={translation}
        />
      )}
      {showHelp && <HelpModal onClose={() => setShowHelp(false)} isMobile={isMobile} />}
      {showSermonList && (
        <SermonList
          userId={user.id}
          currentSermonId={currentSermonId}
          onLoad={handleLoadSermon}
          onNew={handleNewSermon}
          onClose={() => setShowSermonList(false)}
          onDelete={clearDraft}
        />
      )}
      {/* NUEVO: modal de donación cada 60 días */}
      {showPrompt && (
        <DonationPrompt
          onClose={() => setShowPrompt(false)}
          onDonated={markAsDonated}
        />
      )}
      {/* NUEVO: comparación de traducciones */}
      {showComparison && (selectedVerse || selectedVerses.length > 0) && (
        <VerseComparisonModal
          book={book}
          chapter={chapter}
          verses={selectedVerses.length > 0 ? selectedVerses : [selectedVerse]}
          editor={editor}
          onClose={() => setShowComparison(false)}
        />
      )}
      {/* NUEVO: lector completo de confesiones/catecismos */}
      {confessionReaderDoc && (
        <ConfessionReader
          isMobile={isMobile}
          initialDoc={confessionReaderDoc}
          onClose={() => setConfessionReaderDoc(null)}
        />
      )}
    </>
    )
  }

  // ── MOBILE ────────────────────────────────────────────────────────────────
  if (isMobile) {
    return (
      <div className="mobile-layout" style={!online ? { '--offline-bar-height': '34px' } : {}}>
        <div className="mobile-header">
          <h1 className="mobile-title">Púlpito Digital</h1>
          <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
            <SermonsButton onClick={() => setShowSermonList(true)} compact />
            <button aria-label={darkMode ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'} className="theme-toggle" onClick={() => toggleTheme()}>
              {darkMode ? <IconSun /> : <IconMoon />}
            </button>
          </div>
        </div>

        <div
          className="mobile-content"
          onTouchStart={handleTouchStart}
          onTouchEnd={handleTouchEnd}
        >
          <div style={{ display: mobileTab === 'books' ? 'block' : 'none', height: '100%' }}>
            <div className="mobile-books">
              <div className="mobile-books-grid">
                {BOOKS.map(b => (
                  <button key={b.n} className={`mobile-book-btn${book.n === b.n ? ' active' : ''}`}
                    onClick={() => handleSelectBook(b)}>{b.name}</button>
                ))}
              </div>
            </div>
          </div>
          <div
            onTouchStart={e => e.stopPropagation()}
            onTouchEnd={e => e.stopPropagation()}
            style={{ display: mobileTab === 'bible' ? 'block' : 'none', height: '100%' }}
          >
            <BiblePanel book={book} chapter={chapter} onChapterChange={setChapter}
              translation={translation} onTranslationChange={setTranslation}
              selectedVerse={selectedVerse} onSelectVerse={handleSelectVerse}
              editor={editor} onBookChange={handleSelectBook}
              onOpenComparison={() => setShowComparison(true)} />
          </div>
          <div
            onTouchStart={e => e.stopPropagation()}
            onTouchEnd={e => e.stopPropagation()}
            style={{ display: mobileTab === 'editor' ? 'flex' : 'none', flexDirection: 'column', height: '100%' }}
          >
            <SermonEditor {...editorProps} isTouchDevice={true} />
          </div>
          <div
            onTouchStart={e => e.stopPropagation()}
            onTouchEnd={e => e.stopPropagation()}
            style={{ display: mobileTab === 'tools' ? 'block' : 'none', height: '100%', overflowY: 'auto' }}
          >
            <ToolsPanel selectedVerse={selectedVerse} reference={reference}
              translation={translation.toUpperCase()} editor={editor}
              onOpenCanvas={handleOpenCanvas}
              onOpenComparison={() => setShowComparison(true)}
              onNavigateVerse={handleNavigateVerse}
              onOpenConfessionReader={() => setConfessionReaderDoc('heidelberg')} />
            <div style={{ padding: '12px 12px 20px', borderTop: '1px solid var(--border)', marginTop: 8 }}>
              {canInstall && (
                <button onClick={handleInstall} style={{ ...logoutBtnStyle, marginBottom: 8, color: 'var(--accent)', borderColor: 'var(--accent)' }}>
                  📲 Instalar app
                </button>
              )}
              <button onClick={handleLogout} style={logoutBtnStyle}>
                Cerrar sesión ({user.email})
              </button>
            </div>
          </div>
        </div>

        <nav className="mobile-tabbar">
          <button className={`mobile-tab${mobileTab === 'books' ? ' active' : ''}`} onClick={() => setMobileTab('books')}>
            <IconList /><span>Libros</span>
          </button>
          <button className={`mobile-tab${mobileTab === 'bible' ? ' active' : ''}`} onClick={() => setMobileTab('bible')}>
            <IconBook /><span>Biblia</span>
          </button>
          <button className={`mobile-tab${mobileTab === 'editor' ? ' active' : ''}`} onClick={() => setMobileTab('editor')}>
            <IconEdit /><span>Sermón</span>
          </button>
          <button className={`mobile-tab${mobileTab === 'tools' ? ' active' : ''}`} onClick={() => setMobileTab('tools')}>
            <IconTools /><span>Herramientas</span>
          </button>
        </nav>

        {renderOverlays()}
      </div>
    )
  }

  // ── TABLET ────────────────────────────────────────────────────────────────
  if (isTablet) {
    return (
      <div className="tablet-layout" style={!online ? { '--offline-bar-height': '34px' } : {}}>
        <div className="tablet-header">
          <button className="tablet-books-btn" onClick={() => setShowBooksModal(true)}>
            <IconList /><span>{book.name}</span>
            <span style={{ opacity: 0.5, fontSize: '0.7rem' }}>▾</span>
          </button>
          <h1 className="tablet-title">Púlpito Digital</h1>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            <SermonsButton onClick={() => setShowSermonList(true)} compact={false} />
            <SaveIndicator status={saveStatus} />
            <button className="tablet-tools-toggle" onClick={() => setToolsOpen(o => !o)}>
              <IconTools /><span>Herramientas</span>
            </button>
            <button aria-label={darkMode ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'} className="theme-toggle" onClick={() => toggleTheme()}>
              {darkMode ? <IconSun /> : <IconMoon />}
            </button>
          </div>
        </div>

        <div className="tablet-main">
          <div className="tablet-bible">
            <BiblePanel book={book} chapter={chapter} onChapterChange={setChapter}
              translation={translation} onTranslationChange={setTranslation}
              selectedVerse={selectedVerse} onSelectVerse={setSelectedVerse}
              onBookChange={handleSelectBook}
              onOpenComparison={() => setShowComparison(true)}
              onNavigateVerse={handleNavigateVerse}
              onOpenConfessionReader={() => setConfessionReaderDoc('heidelberg')} />
          </div>
          <div className="tablet-editor">
            <SermonEditor {...editorProps} isTouchDevice={true} />
          </div>
          <div className={`confessions-wrapper${confessionsOpen ? ' confessions-wrapper--open' : ''}`}>
            <button className="confessions-tab" onClick={() => setConfessionsOpen(o => !o)}>
              <span className="confessions-tab-icon">📜</span>
              <span className="confessions-tab-label">Confesiones</span>
            </button>
            <div className="confessions-panel-inner">
              <ConfessionsSideList onOpen={slug => { setConfessionReaderDoc(slug); setConfessionsOpen(false) }} />
            </div>
          </div>
          <div className={`tools-wrapper${toolsOpen ? ' tools-wrapper--open' : ''}`}>
            <button className="tools-tab" onClick={() => setToolsOpen(o => !o)}>
              <span className="tools-tab-icon">⚙︎</span>
              <span className="tools-tab-label">Herramientas</span>
              <span className="tools-tab-arrow">{toolsOpen ? '›' : '‹'}</span>
            </button>
            <div className="tools-panel-inner">
              <ToolsPanel selectedVerse={selectedVerse} reference={reference}
                translation={translation.toUpperCase()} editor={editor}
                onOpenCanvas={handleOpenCanvas}
                onOpenComparison={() => setShowComparison(true)}
                onNavigateVerse={handleNavigateVerse}
              onOpenConfessionReader={() => setConfessionReaderDoc('heidelberg')} />
              <div style={{ padding: '10px 12px', borderTop: '1px solid var(--border)', marginTop: 'auto' }}>
                {canInstall && (
                <button onClick={handleInstall} style={{ ...logoutBtnStyle, marginBottom: 8, color: 'var(--accent)', borderColor: 'var(--accent)' }}>
                  📲 Instalar app
                </button>
              )}
              <button onClick={handleLogout} style={logoutBtnStyle}>
                  Cerrar sesión
                </button>
              </div>
            </div>
          </div>
        </div>

        {showBooksModal && (
          <div className="tablet-books-overlay" onClick={() => setShowBooksModal(false)}>
            <div className="tablet-books-modal" onClick={e => e.stopPropagation()}>
              <div className="tablet-books-modal-header">
                <span>Seleccionar libro</span>
                <button aria-label="Cerrar" onClick={() => setShowBooksModal(false)}>✕</button>
              </div>
              <div className="mobile-books-grid" style={{ padding: 12 }}>
                {BOOKS.map(b => (
                  <button key={b.n} className={`mobile-book-btn${book.n === b.n ? ' active' : ''}`}
                    onClick={() => handleSelectBook(b)}>{b.name}</button>
                ))}
              </div>
            </div>
          </div>
        )}

        {renderOverlays()}
      </div>
    )
  }

  // ── DESKTOP ───────────────────────────────────────────────────────────────
  return (
    <div className="layout" style={!online ? { '--offline-bar-height': '34px' } : {}}>
      {/* ── Sidebar colapsable ── */}
      <div className={`sidebar-wrapper${sidebarOpen ? ' sidebar-wrapper--open' : ''}`}>

        {/* Tab de colapso — siempre visible */}
        <button className="sidebar-tab" onClick={toggleSidebar}>
          <span className="sidebar-tab-arrow">{sidebarOpen ? '‹' : '›'}</span>
          <span className="sidebar-tab-label">Libros</span>
          <span className="sidebar-tab-arrow">{sidebarOpen ? '‹' : '›'}</span>
        </button>

        {/* Íconos siempre visibles en la tira */}
        <div className="sidebar-icons">
          <button aria-label={darkMode ? 'Modo día' : 'Modo noche'} className="sidebar-icon-btn" onClick={() => toggleTheme()}
            title={darkMode ? 'Modo día' : 'Modo noche'}>
            {darkMode ? <IconSun /> : <IconMoon />}
          </button>
          <button aria-label="Mis sermones" className="sidebar-icon-btn" onClick={() => setShowSermonList(true)}
            title="Mis sermones">
            <IconFolders />
          </button>
          <button aria-label="Cerrar sesión" className="sidebar-icon-btn" onClick={handleLogout}
            title="Cerrar sesión" style={{ marginTop: 'auto' }}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor"
              strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/>
              <polyline points="16 17 21 12 16 7"/>
              <line x1="21" y1="12" x2="9" y2="12"/>
            </svg>
          </button>
        </div>

        {/* Panel expandido */}
        <aside className="sidebar sidebar-inner">
          <div className="sidebar-header">
            <h1>Púlpito Digital</h1>
            <button aria-label={darkMode ? 'Modo día' : 'Modo noche'} className="theme-toggle" onClick={() => toggleTheme()}
              title={darkMode ? 'Modo día' : 'Modo noche'}>
              {darkMode ? <IconSun /> : <IconMoon />}
            </button>
          </div>

          <h2>Sermones</h2>
          <button onClick={() => setShowSermonList(true)} style={{
            display: 'flex', alignItems: 'center', gap: 7,
            width: '100%', padding: '0.3rem 0.55rem',
            background: 'var(--btn-bg)', border: '1px solid var(--btn-border)',
            borderRadius: 'var(--radius)', color: 'var(--text-muted)',
            fontSize: '0.82rem', cursor: 'pointer', marginBottom: 2, transition: 'all 0.12s',
          }}>
            <IconFolders /> Mis sermones
          </button>
          <div style={{ padding: '2px 2px', marginBottom: 4 }}>
            <SaveIndicator status={saveStatus} />
          </div>

          <div style={{
            display: 'flex', alignItems: 'center', gap: 8,
            padding: '7px 9px', margin: '0.5rem 0',
            background: 'var(--btn-bg)', border: '1px solid var(--btn-border)', borderRadius: 8,
          }}>
            <span style={{
              width: 9, height: 9, borderRadius: '50%', flexShrink: 0,
              background: online ? '#4ade80' : '#f97316',
              boxShadow: online
                ? '0 0 0 3px rgba(74,222,128,0.2)'
                : '0 0 0 3px rgba(249,115,22,0.2)',
              transition: 'background 0.3s, box-shadow 0.3s',
            }} />
            <span style={{
              flex: 1, fontSize: '0.7rem', color: 'var(--text-muted)',
              overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
            }}>
              {user.email}
            </span>
            <button onClick={handleLogout} title="Cerrar sesión" style={{
              padding: '3px 8px', fontSize: '0.68rem',
              background: 'transparent', border: '1px solid var(--btn-border)',
              borderRadius: 5, color: 'var(--text-muted)',
              cursor: 'pointer', flexShrink: 0, transition: 'all 0.15s',
            }}>Salir</button>
          </div>

          <h2>Libros</h2>
          {BOOKS.map(b => (
            <button key={b.n} className={`book-btn${book.n === b.n ? ' active' : ''}`}
              onClick={() => { setBook(b); setChapter(1); setSelectedVerse(null) }}>
              {b.name}
            </button>
          ))}
        </aside>

      </div>

      {sidebarOpen && <div className="resizer" onMouseDown={startDrag(setSidebarW)} />}

      <div className="bible-panel" style={{ width: bibleW }}>
        <BiblePanel book={book} chapter={chapter} onChapterChange={setChapter}
          translation={translation} onTranslationChange={setTranslation}
          selectedVerse={selectedVerse} onSelectVerse={setSelectedVerse}
          editor={editor} onSelectMultiple={setSelectedVerses} onRunExegesis={handleRunExegesis}
          onBookChange={handleSelectBook}
          onOpenComparison={() => setShowComparison(true)} />
      </div>

      <div className="resizer" onMouseDown={startDrag(setBibleW)} />

      <div className="editor-container">
        <SermonEditor {...editorProps} isTouchDevice={false} />
      </div>

      <div className={`confessions-wrapper${confessionsOpen ? ' confessions-wrapper--open' : ''}`}>
        <button className="confessions-tab" onClick={() => setConfessionsOpen(o => !o)}>
          <span className="confessions-tab-icon">📜</span>
          <span className="confessions-tab-label">Confesiones</span>
        </button>
        <div className="confessions-panel-inner">
          <ConfessionsSideList onOpen={slug => { setConfessionReaderDoc(slug); setConfessionsOpen(false) }} />
        </div>
      </div>

      <div className={`tools-wrapper${toolsOpen ? ' tools-wrapper--open' : ''}`}>
        <button className="tools-tab" onClick={() => setToolsOpen(o => !o)}>
          <span className="tools-tab-icon">⚙︎</span>
          <span className="tools-tab-label">Herramientas</span>
          <span className="tools-tab-arrow">{toolsOpen ? '›' : '‹'}</span>
        </button>
        <div className="tools-panel-inner">
          <ToolsPanel selectedVerse={selectedVerse} reference={reference}
            translation={translation.toUpperCase()} editor={editor}
            onOpenCanvas={handleOpenCanvas}
            onOpenComparison={() => setShowComparison(true)}
            onNavigateVerse={handleNavigateVerse}
              onOpenConfessionReader={() => setConfessionReaderDoc('heidelberg')} />
        </div>
      </div>

      {renderOverlays()}
    </div>
  )
}

const logoutBtnStyle = {
  width: '100%', padding: '6px 8px',
  background: 'transparent', border: '1px solid var(--btn-border)',
  borderRadius: 6, color: 'var(--text-muted)',
  fontSize: '0.75rem', cursor: 'pointer',
  transition: 'all 0.15s', textAlign: 'left',
}


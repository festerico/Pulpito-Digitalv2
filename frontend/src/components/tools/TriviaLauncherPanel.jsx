import { useEffect, useState } from 'react'
import { bibleCache, loadBible } from './BibleSearchPanel.jsx'
import { buildTriviaHTML } from './triviaTemplate.js'
import { IconTrivia } from './shared.jsx'
import { supabase } from '../../lib/supabase'
import { notify } from '../../lib/dialogs'
import { getVersePlainFromLocal } from '../SermonUtils.js'

// Traducción de la que salen los textos que se muestran al responder cada pregunta.
const TRIVIA_TRANSLATION = 'nbla'

// ── TriviaLauncherPanel ───────────────────────────────────────────────────────
export function TriviaLauncherPanel({ apiUrl }) {
  const [triviaUrl, setTriviaUrl] = useState(null)

  // La trivia vive en una ventana aparte (blob) sin sesión propia ni acceso a la
  // Biblia. Le contestamos, solo a ventanas de este mismo origen:
  //   pd-need-token → access_token de Supabase vigente (nunca se escribe en el HTML)
  //   pd-verse      → texto del pasaje leído de la Biblia local
  useEffect(() => {
    async function onMessage(e) {
      if (e.origin !== window.location.origin || !e.source || !e.data) return
      const { type, id } = e.data
      if (type === 'pd-need-token') {
        let token = null
        try {
          const { data } = e.data.force ? await supabase.auth.refreshSession() : await supabase.auth.getSession()
          token = data?.session?.access_token || null
        } catch { /* sin sesión */ }
        e.source.postMessage({ type: 'pd-token', id, token }, e.origin)
      } else if (type === 'pd-verse') {
        let text = null
        try { text = await getVersePlainFromLocal(TRIVIA_TRANSLATION, String(e.data.ref || '')) } catch { /* sin texto */ }
        e.source.postMessage({ type: 'pd-verse-result', id, text }, e.origin)
      }
    }
    window.addEventListener('message', onMessage)
    return () => window.removeEventListener('message', onMessage)
  }, [])

  async function openTrivia() {
    if (triviaUrl) URL.revokeObjectURL(triviaUrl)
    // Pre-cargar una traducción si no hay ninguna en cache
    const BIBLE_FILES = ['/bibles/ntv.json','/bibles/nvi.json','/bibles/nbla.json','/bibles/rv1960.json','/bibles/lbla.json']
    let bibleLoaded = BIBLE_FILES.some(f => bibleCache[f])
    if (!bibleLoaded) {
      try { await loadBible(BIBLE_FILES[0]) } catch {}
    }
    const html = buildTriviaHTML(apiUrl)
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' })
    const url  = URL.createObjectURL(blob)
    setTriviaUrl(url)
    const win  = window.open(url, '_blank', 'width=700,height=700,menubar=no,toolbar=no,location=no,status=no')
    if (!win || win.closed || typeof win.closed === 'undefined') {
      // Un archivo descargado no tendría sesión con la que generar preguntas: mejor avisar.
      URL.revokeObjectURL(url)
      setTriviaUrl(null)
      notify('El navegador bloqueó la ventana de la trivia. Permití las ventanas emergentes para este sitio y volvé a intentar.', { type: 'error' })
    } else {
      win.addEventListener('pagehide', () => { URL.revokeObjectURL(url); setTriviaUrl(null) })
    }
  }

  return (
    <div style={{ marginTop: 4 }}>
      <p style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginBottom: 8, lineHeight: 1.4 }}>
        Abre una ventana con trivia bíblica generada por IA. Podés proyectarla a TV o usarla en grupo.
      </p>
      <button
        onClick={openTrivia}
        style={{
          width: '100%', padding: '8px 0', fontSize: '0.78rem', fontWeight: 700,
          background: 'var(--accent-fill)', border: '1px solid var(--accent-fill)',
          borderRadius: 6, color: '#fff', cursor: 'pointer',
          display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6,
        }}
      >
        <IconTrivia /> Abrir Trivia Bíblica
      </button>
    </div>
  )
}

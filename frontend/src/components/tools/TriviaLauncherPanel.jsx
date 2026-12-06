import { useState } from 'react'
import { bibleCache, loadBible } from './BibleSearchPanel.jsx'
import { buildTriviaHTML } from './triviaTemplate.js'
import { IconTrivia } from './shared.jsx'

// ── TriviaLauncherPanel ───────────────────────────────────────────────────────
export function TriviaLauncherPanel({ apiUrl }) {
  const [triviaUrl, setTriviaUrl] = useState(null)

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
      const link = document.createElement('a')
      link.href = url; link.download = 'trivia-biblica.html'
      document.body.appendChild(link); link.click(); document.body.removeChild(link)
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
          background: 'var(--accent)', border: '1px solid var(--accent)',
          borderRadius: 6, color: '#fff', cursor: 'pointer',
          display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6,
        }}
      >
        <IconTrivia /> Abrir Trivia Bíblica
      </button>
    </div>
  )
}

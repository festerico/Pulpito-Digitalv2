import { useState } from 'react'
import { searchLibrary, askLibrary, insertLibrarySummary } from '../../services/library'
import { agruparRefs, partirResaltado } from '../../utils/libraryText'
import LibraryPageModal from '../LibraryPageModal'
import { IconInsert, IconLoader, IconSearch } from './shared.jsx'

const muted = { fontSize: '0.72rem', color: 'var(--text-muted)', margin: 0, lineHeight: 1.45 }
const aviso = {
  marginTop: 6, padding: '5px 9px', fontSize: '0.72rem', color: 'var(--text-muted)',
  background: 'var(--bg-main)', border: '1px solid var(--border)', borderRadius: 5,
}
const linkBtn = {
  background: 'none', border: 'none', cursor: 'pointer', color: 'var(--accent)',
  fontSize: '0.65rem', fontWeight: 600, padding: '2px 0',
}

function Resaltado({ texto }) {
  return partirResaltado(texto).map((p, i) =>
    p.marca ? <mark key={i} style={{ background: 'rgba(201,162,39,0.25)', color: 'inherit', borderRadius: 2 }}>{p.texto}</mark> : <span key={i}>{p.texto}</span>)
}

function Cita({ autor, titulo, pagina, seccion }) {
  return (
    <>
      <div style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--accent)' }}>
        {autor ? `${autor} — ` : ''}{titulo} · p. {pagina}
      </div>
      {seccion && <div style={{ fontSize: '0.64rem', color: 'var(--text-faint)', marginBottom: 2 }}>{seccion}</div>}
    </>
  )
}

export function LibrarySearchPanel({ editor, onNavigateVerse }) {
  const [modo, setModo]       = useState('buscar')   // 'buscar' (palabras) | 'preguntar' (IA)
  const [query, setQuery]     = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError]     = useState('')
  const [libre, setLibre]     = useState(null)       // { items, modo }
  const [tema, setTema]       = useState(null)       // respuesta de /api/library-search
  const [pagina, setPagina]   = useState(null)       // ventana de lectura
  const [insertado, setInsertado] = useState(false)

  async function enviar(e) {
    e.preventDefault()
    const q = query.trim()
    if (q.length < 2 || loading) return
    setLoading(true); setError('')
    try {
      if (modo === 'buscar') { setLibre(await searchLibrary(q)); setTema(null) }
      else { setTema(await askLibrary(q)); setLibre(null) }
    } catch (err) {
      console.error('[library]', err)
      setError(err?.message || 'No se pudo consultar la biblioteca')
    } finally { setLoading(false) }
  }

  const abrir = (it, o) => setPagina({
    fuenteId: it.fuente_id ?? o?.fuente_id, pagina: it.pagina,
    titulo: it.titulo ?? o?.titulo, autor: it.autor ?? o?.autor, seccion: it.seccion,
  })

  function insertarResumen() {
    if (insertLibrarySummary(editor, tema)) { setInsertado(true); setTimeout(() => setInsertado(false), 1800) }
  }

  const tab = activo => ({
    flex: 1, padding: '4px 6px', fontSize: '0.7rem', fontWeight: 600, cursor: 'pointer', borderRadius: 5,
    background: activo ? 'var(--accent)' : 'transparent',
    color: activo ? '#fff' : 'var(--text-muted)',
    border: `1px solid ${activo ? 'var(--accent)' : 'var(--btn-border)'}`,
  })

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      <div style={{ display: 'flex', gap: 4 }}>
        <button style={tab(modo === 'buscar')}    onClick={() => setModo('buscar')}>Buscar palabras</button>
        <button style={tab(modo === 'preguntar')} onClick={() => setModo('preguntar')}>Por tema (IA)</button>
      </div>

      <form onSubmit={enviar} style={{ display: 'flex', gap: 5 }}>
        <input
          value={query}
          onChange={e => setQuery(e.target.value)}
          placeholder={modo === 'buscar' ? '"propiciación", "pacto de obras"…' : 'justificación, decretos de Dios…'}
          style={{
            flex: 1, padding: '6px 9px', fontSize: '0.8rem', background: 'var(--bg-main)',
            border: '1px solid var(--btn-border)', borderRadius: 6, color: 'var(--text)', outline: 'none',
          }}
        />
        <button type="submit" disabled={loading || query.trim().length < 2} style={{
          padding: '6px 10px', borderRadius: 6, cursor: 'pointer', background: 'var(--accent)', border: 'none',
          color: '#fff', display: 'flex', alignItems: 'center', gap: 4, fontSize: '0.8rem',
          opacity: loading || query.trim().length < 2 ? 0.6 : 1,
        }}>
          {loading ? <IconLoader /> : <IconSearch />}{loading ? '' : 'Ir'}
        </button>
      </form>

      {modo === 'preguntar' && !tema && !loading && !error && (
        <p style={{ ...muted, fontStyle: 'italic' }}>
          Amplía el tema con sinónimos, busca en tus libros y resume lo que dice cada obra por separado.
          Si dos autores difieren, lo marca.
        </p>
      )}

      {error && (
        <div style={{ padding: '5px 9px', fontSize: '0.72rem', color: 'var(--danger-soft)',
          background: 'rgba(248,113,113,0.08)', border: '1px solid rgba(248,113,113,0.25)', borderRadius: 5 }}>
          {error}
        </div>
      )}

      {/* ── Resultados: búsqueda por palabras ── */}
      {libre && (
        libre.items.length === 0 ? (
          <p style={{ ...muted, fontStyle: 'italic' }}>Ningún fragmento de tus libros contiene esas palabras.</p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10, maxHeight: 420, overflowY: 'auto' }}>
            {libre.modo === 'alguna' && (
              <div style={aviso}>Ningún fragmento tiene todas las palabras. Se muestran los que tienen alguna.</div>
            )}
            {libre.items.map(it => (
              <div key={it.id} style={{ borderLeft: '2px solid var(--accent)', paddingLeft: 8 }}>
                <Cita {...it} />
                <p style={muted}><Resaltado texto={it.extracto} /></p>
                <button style={linkBtn} onClick={() => abrir(it)}>Leer página completa ↗</button>
              </div>
            ))}
          </div>
        )
      )}

      {/* ── Resultados: por tema con síntesis ── */}
      {tema && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10, maxHeight: 460, overflowY: 'auto' }}>
          {tema.aviso && <div style={aviso}>{tema.aviso}</div>}
          {tema.obras.length === 0 ? (
            <p style={{ ...muted, fontStyle: 'italic' }}>
              Ninguna de tus fuentes trata este tema con esas palabras. Probá con otro término.
            </p>
          ) : (
            <>
              {tema.obras.map(o => (
                <div key={o.fuente_id} style={{ borderLeft: '2px solid var(--accent)', paddingLeft: 8 }}>
                  <div style={{ fontSize: '0.74rem', fontWeight: 700, color: 'var(--accent)' }}>
                    {o.autor ? `${o.autor} — ` : ''}{o.titulo}
                  </div>
                  {o.sintesis && <p style={{ ...muted, color: 'var(--text)', margin: '3px 0 4px' }}>{o.sintesis}</p>}
                  {o.fragmentos.map(f => {
                    const refs = agruparRefs(f.refs).slice(0, 8)
                    return (
                      <details key={f.id} style={{ margin: '3px 0' }}>
                        <summary style={{ fontSize: '0.66rem', color: 'var(--text-faint)', cursor: 'pointer' }}>
                          [{f.label}] p. {f.pagina}{f.seccion ? ` · ${f.seccion}` : ''}
                        </summary>
                        <p style={{ ...muted, marginTop: 3 }}>{f.extracto}</p>
                        {refs.length > 0 && (
                          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, margin: '4px 0' }}>
                            <span style={{ fontSize: '0.62rem', color: 'var(--text-faint)' }}>Pasajes que cita el autor:</span>
                            {refs.map(r => (
                              <button key={r.label} onClick={() => onNavigateVerse?.(r.usfm, r.chapter, r.verse)}
                                disabled={!onNavigateVerse}
                                style={{ ...linkBtn, border: '1px solid var(--btn-border)', borderRadius: 4, padding: '1px 6px' }}>
                                {r.label}
                              </button>
                            ))}
                          </div>
                        )}
                        <button style={linkBtn} onClick={() => abrir({ fuente_id: o.fuente_id, pagina: f.pagina, seccion: f.seccion }, o)}>
                          Leer página completa ↗
                        </button>
                      </details>
                    )
                  })}
                </div>
              ))}
              {tema.diferencias && (
                <div style={aviso}><strong>Diferencias entre las obras: </strong>{tema.diferencias}</div>
              )}
              {tema.nota && <div style={aviso}>{tema.nota}</div>}
              <p style={{ ...muted, fontSize: '0.62rem', color: 'var(--text-faint)' }}>
                Síntesis generada por IA a partir de extractos: verificala leyendo la página.
                Los pasajes listados son los que el autor escribe en ese extracto.
                {tema.consulta ? ` Búsqueda: ${tema.consulta.replace(/"/g, '')}.` : ''}
              </p>
              {editor && tema.obras.some(o => o.sintesis) && (
                <button onClick={insertarResumen} className="tool-btn" style={{ alignSelf: 'flex-start' }}>
                  <IconInsert /> {insertado ? '✓ Insertado' : 'Insertar síntesis en el sermón'}
                </button>
              )}
            </>
          )}
        </div>
      )}

      {pagina && <LibraryPageModal {...pagina} editor={editor} onClose={() => setPagina(null)} />}
    </div>
  )
}

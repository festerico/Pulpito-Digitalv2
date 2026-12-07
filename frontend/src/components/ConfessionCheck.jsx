import { useEffect, useState } from 'react'
import { extractCitations, verifyCitations } from '../utils/confessionCitations'

const ICON = { ok: ['✓', 'Existe'], missing: ['⚠', 'No existe'], unverifiable: ['○', 'Sin contrastar'] }

/** Contrasta con los textos locales las citas confesionales de un análisis de IA. */
export default function ConfessionCheck({ text }) {
  const [items, setItems] = useState(null)

  useEffect(() => {
    let off = false
    setItems(null)
    if (!extractCitations(text).length) return
    verifyCitations(text).then((r) => !off && setItems(r))
    return () => {
      off = true
    }
  }, [text])

  if (!items?.length) return null
  const count = (s) => items.filter((i) => i.status === s).length
  // Lo que no existe va primero: es lo que el lector no puede pasar por alto.
  const order = { missing: 0, ok: 1, unverifiable: 2 }
  const sorted = [...items].sort((a, b) => order[a.status] - order[b.status])
  const [ok, missing, unk] = [count('ok'), count('missing'), count('unverifiable')]

  return (
    <details className="cc" open={missing > 0}>
      <summary>
        <span>📚 Referencias confesionales</span>
        {ok > 0 && <span className="cc-tag cc-ok">{ok} existen</span>}
        {missing > 0 && <span className="cc-tag cc-bad">{missing} no existen</span>}
        {unk > 0 && <span className="cc-tag cc-unk">{unk} sin contrastar</span>}
      </summary>
      <ul>
        {sorted.map((c) => (
          <li key={`${c.slug}|${c.ref}`} className={`cc-item cc-${c.status}`}>
            <span className="cc-icon" role="img" aria-label={ICON[c.status][1]}>
              {ICON[c.status][0]}
            </span>
            <div>
              <strong>{c.display}</strong>
              {c.excerpt && (
                <q className="cc-excerpt" lang="en">
                  {c.excerpt}
                </q>
              )}
              {c.note && <div className="cc-note">{c.note}</div>}
            </div>
          </li>
        ))}
      </ul>
      <p className="cc-foot">
        Se verifica que la referencia exista y se muestra el texto real (la edición incluida en la app está en inglés).
        Que ese texto respalde lo que afirma el análisis lo tenés que juzgar vos.
      </p>
    </details>
  )
}

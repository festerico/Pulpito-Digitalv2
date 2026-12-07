// Renderiza el Markdown que devuelve la IA (negritas, itálicas, títulos, listas)
// como elementos React. No usa innerHTML: el texto nunca se interpreta como HTML.
// Tolera texto parcial mientras llega por streaming.

const INLINE_RE = /(\*\*[^*\n]+?\*\*|__[^_\n]+?__|\*[^*\s\n][^*\n]*?\*|_[^_\s\n][^_\n]*?_)/g

function inline(text, keyBase) {
  const out = []
  let last = 0, m, i = 0
  INLINE_RE.lastIndex = 0
  while ((m = INLINE_RE.exec(text))) {
    if (m.index > last) out.push(clean(text.slice(last, m.index)))
    const tok = m[0]
    const k = `${keyBase}-${i++}`
    if (tok.startsWith('**') || tok.startsWith('__')) out.push(<strong key={k}>{tok.slice(2, -2)}</strong>)
    else out.push(<em key={k}>{tok.slice(1, -1)}</em>)
    last = m.index + tok.length
  }
  if (last < text.length) out.push(clean(text.slice(last)))
  return out
}

// Asteriscos sueltos (p. ej. un ** sin cerrar mientras llega el stream)
const clean = s => s.replace(/\*\*/g, '')

export default function ExegesisText({ text = '', className = '' }) {
  const lines = text.replace(/\r/g, '').split('\n')
  const blocks = []
  let para = [], list = null

  const flushPara = () => { if (para.length) { blocks.push({ t: 'p', lines: para }); para = [] } }
  const flushList = () => { if (list) { blocks.push(list); list = null } }
  const flush = () => { flushPara(); flushList() }

  for (const raw of lines) {
    const line = raw.trimEnd()
    const s = line.trim()
    let m
    if (!s) { flush(); continue }
    if ((m = s.match(/^#{1,6}\s+(.*)$/))) { flush(); blocks.push({ t: 'h', text: m[1].replace(/\*\*/g, '') }); continue }
    // Línea entera en negrita: "**1. DATOS DEL LIBRO**" → título de sección
    if ((m = s.match(/^\*\*([^*]+)\*\*:?$/))) { flush(); blocks.push({ t: 'h', text: m[1] }); continue }
    if (/^(-{3,}|\*{3,}|_{3,})$/.test(s)) { flush(); blocks.push({ t: 'hr' }); continue }
    if ((m = s.match(/^>\s?(.*)$/))) { flush(); blocks.push({ t: 'q', text: m[1] }); continue }
    if ((m = line.match(/^(\s*)(?:[-*•])\s+(.*)$/)) || (m = line.match(/^(\s*)(\d+[.)])\s+(.*)$/))) {
      flushPara()
      const ordered = m.length === 4
      const item = { text: ordered ? m[3] : m[2], num: ordered ? m[2] : null, sub: m[1].length >= 2 }
      if (!list) list = { t: 'ul', items: [] }
      list.items.push(item)
      continue
    }
    flushList()
    para.push(s)
  }
  flush()

  return (
    <div className={`exg ${className}`}>
      {blocks.map((b, bi) => {
        const k = `b${bi}`
        if (b.t === 'h') return <h3 key={k} className="exg-h">{inline(b.text, k)}</h3>
        if (b.t === 'hr') return <hr key={k} className="exg-hr" />
        if (b.t === 'q') return <blockquote key={k} className="exg-q">{inline(b.text, k)}</blockquote>
        if (b.t === 'ul') return (
          <ul key={k} className="exg-ul">
            {b.items.map((it, ii) => (
              <li key={ii} className={`${it.sub ? 'exg-sub' : ''} ${it.num ? 'exg-num' : ''}`}>
                {it.num && <span className="exg-n">{it.num}</span>}
                {inline(it.text, `${k}-${ii}`)}
              </li>
            ))}
          </ul>
        )
        return (
          <p key={k} className="exg-p">
            {b.lines.map((l, li) => <span key={li}>{li > 0 && <br />}{inline(l, `${k}-${li}`)}</span>)}
          </p>
        )
      })}
    </div>
  )
}

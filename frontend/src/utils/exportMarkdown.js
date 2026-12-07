import { notify } from '../lib/dialogs'

// Convierte el JSON de TipTap a Markdown. Pensado para pasar el sermón a otras
// herramientas (Obsidian, Notion, un blog, control de versiones…).
// No escapa caracteres especiales: el texto de un sermón rara vez los necesita.

function applyMarks(text, marks = []) {
  if (!text) return ''
  const lead = text.match(/^\s*/)[0]
  const trail = text.match(/\s*$/)[0]
  let core = text.slice(lead.length, text.length - trail.length)
  if (!core) return text
  for (const m of marks) {
    if (m.type === 'code') core = `\`${core}\``
    else if (m.type === 'bold') core = `**${core}**`
    else if (m.type === 'italic') core = `*${core}*`
    else if (m.type === 'strike') core = `~~${core}~~`
    else if (m.type === 'link' && m.attrs?.href) core = `[${core}](${m.attrs.href})`
  }
  return lead + core + trail
}

function inline(node) {
  return (node.content || [])
    .map((c) => (c.type === 'text' ? applyMarks(c.text || '', c.marks) : c.type === 'hardBreak' ? '  \n' : ''))
    .join('')
}

const indent = (s, pad) =>
  s
    .split('\n')
    .map((l, i) => (i === 0 || !l ? l : pad + l))
    .join('\n')

function list(node, ordered) {
  const start = node.attrs?.start ?? 1
  return (node.content || [])
    .map((item, i) => {
      const bullet = ordered ? `${start + i}. ` : '- '
      const parts = (item.content || []).map(block).filter((s) => s !== '')
      return bullet + indent(parts.join('\n'), ' '.repeat(bullet.length))
    })
    .join('\n')
}

function block(node) {
  switch (node.type) {
    case 'heading':
      return `${'#'.repeat(Math.min(6, node.attrs?.level || 1))} ${inline(node)}`
    case 'paragraph':
      return inline(node)
    case 'blockquote':
      return (node.content || [])
        .map(block)
        .join('\n\n')
        .split('\n')
        .map((l) => (l ? `> ${l}` : '>'))
        .join('\n')
    case 'bulletList':
      return list(node, false)
    case 'orderedList':
      return list(node, true)
    case 'horizontalRule':
      return '---'
    case 'codeBlock':
      return '```\n' + (node.content || []).map((c) => c.text || '').join('') + '\n```'
    case 'image':
      return node.attrs?.src && !node.attrs.src.startsWith('data:')
        ? `![${node.attrs.alt || ''}](${node.attrs.src})`
        : ''
    default:
      return (node.content || []).map(block).filter(Boolean).join('\n\n')
  }
}

export function docToMarkdown(doc) {
  const body = (doc?.content || [])
    .map(block)
    .join('\n\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
  return body ? body + '\n' : ''
}

export function docTitle(doc) {
  const h = (doc?.content || []).find((n) => n.type === 'heading')
  return h ? inline(h).replace(/[*~`]/g, '').trim() : ''
}

export function slugify(s) {
  return (
    String(s || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 60) || 'sermon'
  )
}

export function exportToMarkdown(editor) {
  if (!editor) return notify('No hay editor disponible', { type: 'error' })
  const doc = editor.getJSON()
  const md = docToMarkdown(doc)
  if (!md) return notify('El sermón está vacío', { type: 'error' })
  const url = URL.createObjectURL(new Blob([md], { type: 'text/markdown;charset=utf-8' }))
  const a = document.createElement('a')
  a.href = url
  a.download = `${slugify(docTitle(doc))}.md`
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
  notify('Sermón exportado a Markdown', { type: 'success' })
}

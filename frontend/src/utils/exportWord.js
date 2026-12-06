import { notify } from '../lib/dialogs'
import { Document, Packer, Paragraph, TextRun, ImageRun, AlignmentType } from 'docx'
import { saveAs } from 'file-saver'

// ── Convierte textAlign de Tiptap a AlignmentType de docx ────────────────────
function toDocxAlign(textAlign) {
  switch (textAlign) {
    case 'center':  return AlignmentType.CENTER
    case 'right':   return AlignmentType.RIGHT
    case 'justify': return AlignmentType.JUSTIFIED
    default:        return AlignmentType.LEFT
  }
}

// ── Convierte base64 a Uint8Array ─────────────────────────────────────────────
function base64ToUint8Array(base64) {
  const binary = atob(base64)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i)
  return bytes
}

// ── Extrae texto plano de un nodo JSON ────────────────────────────────────────
function extractText(node) {
  if (!node) return ''
  if (node.text !== undefined) return node.text
  return (node.content || []).map(extractText).join('')
}

// ── Convierte nodos inline (texto con marcas) a TextRun[] ────────────────────
// Maneja bold, italic, underline, color y hardBreaks
function inlineToRuns(nodes = [], baseCtx = {}) {
  const runs = []

  nodes.forEach(n => {
    if (n.type === 'hardBreak') {
      runs.push(new TextRun({ break: 1 }))
      return
    }
    if (n.type === 'image') {
      const src = n.attrs?.src
      if (src?.startsWith('data:image')) {
        runs.push(new ImageRun({
          data: base64ToUint8Array(src.split(',')[1]),
          transformation: { width: 480, height: 280 },
        }))
      }
      return
    }
    if (n.type !== 'text') return

    const marks  = n.marks || []
    const bold   = baseCtx.bold   || marks.some(m => m.type === 'bold')
    const italic = baseCtx.italic || marks.some(m => m.type === 'italic')
    const underl = baseCtx.underline || marks.some(m => m.type === 'underline')
    const colorM = marks.find(m => m.type === 'textStyle')
    const color  = colorM?.attrs?.color?.replace('#', '') || baseCtx.color

    const props = { text: n.text || '' }
    if (bold)   props.bold     = true
    if (italic) props.italics  = true
    if (underl) props.underline = { type: 'single' }
    if (color)  props.color    = color

    runs.push(new TextRun(props))
  })

  return runs
}

// ── Marcador de viñeta según el estilo elegido en el editor ──────────────────
const BULLET_MARKERS = { disc: '•', dash: '–', arrow: '→', diamond: '◆' }

// ── Procesa un nodo JSON a array de Paragraph[] ───────────────────────────────
function nodeToParas(node, outlineItems = []) {
  if (!node) return []
  const paras = []

  switch (node.type) {

    // ── Títulos ──────────────────────────────────────────────────────────────
    case 'heading': {
      const level = node.attrs?.level ?? 1
      const sizes = { 1: 36, 2: 28, 3: 24 }
      const sz    = sizes[level] || 24
      const text  = extractText(node)
      if (!text.trim()) break

      paras.push(new Paragraph({
        children: [new TextRun({ text, bold: true, size: sz, color: '1a1a1a' })],
        spacing: { before: level === 1 ? 320 : 240, after: level === 1 ? 160 : 100 },
        alignment: toDocxAlign(node.attrs?.textAlign),
      }))

      // Para el bosquejo al final
      const outlineSizes = { 1: 30, 2: 24, 3: 20 }
      const outlineIndent = { 1: 0, 2: 400, 3: 800 }
      outlineItems.push(new Paragraph({
        children: [new TextRun({
          text, bold: level === 1, italics: level === 3,
          size: outlineSizes[level] || 20,
        })],
        indent: { left: outlineIndent[level] || 0 },
        spacing: { before: 120, after: 60 },
      }))
      break
    }

    // ── Párrafo ──────────────────────────────────────────────────────────────
    case 'paragraph': {
      const runs = inlineToRuns(node.content || [])
      const text = extractText(node)
      if (!text.trim()) {
        paras.push(new Paragraph({ children: [], spacing: { before: 60, after: 60 } }))
        break
      }
      paras.push(new Paragraph({
        children: runs.length ? runs : [new TextRun({ text })],
        spacing: { before: 80, after: 80 },
        line: 340,
        alignment: toDocxAlign(node.attrs?.textAlign),
      }))
      break
    }

    // ── Blockquote (versículos) — itálica con sangría, sin borde ──────────────
    case 'blockquote': {
      ;(node.content || []).forEach((inner, innerIdx) => {
        if (inner.type !== 'paragraph') {
          paras.push(...nodeToParas(inner, outlineItems))
          return
        }
        const runs = inlineToRuns(inner.content || [], { italic: true })
        const text = extractText(inner)
        if (!text.trim()) return
        paras.push(new Paragraph({
          children: runs.length ? runs : [new TextRun({ text, italics: true })],
          indent: { left: 500 },
          spacing: { before: 80, after: 80 },
          line: 340,
        }))
      })
      break
    }

    // ── Lista no ordenada ────────────────────────────────────────────────────
    case 'bulletList': {
      const marker = BULLET_MARKERS[node.attrs?.listStyle] || BULLET_MARKERS.disc
      ;(node.content || []).forEach(item => {
        // listItem puede tener párrafos Y blockquotes anidados
        ;(item.content || []).forEach(child => {
          if (child.type === 'paragraph') {
            const runs = inlineToRuns(child.content || [])
            const text = extractText(child)
            if (!text.trim()) return
            paras.push(new Paragraph({
              children: [new TextRun({ text: `${marker} ` }), ...(runs.length ? runs : [new TextRun({ text })])],
              indent: { left: 400 },
              spacing: { before: 60, after: 60 },
            }))
          } else {
            // blockquote u otro bloque anidado dentro del listItem
            paras.push(...nodeToParas(child, outlineItems))
          }
        })
      })
      break
    }

    // ── Lista ordenada ───────────────────────────────────────────────────────
    case 'orderedList': {
      let num = 1
      ;(node.content || []).forEach(item => {
        ;(item.content || []).forEach(child => {
          if (child.type === 'paragraph') {
            const runs = inlineToRuns(child.content || [])
            const text = extractText(child)
            if (!text.trim()) return
            paras.push(new Paragraph({
              children: [new TextRun({ text: `${num}. ` }), ...(runs.length ? runs : [new TextRun({ text })])],
              indent: { left: 400 },
              spacing: { before: 60, after: 60 },
            }))
            num++
          } else {
            paras.push(...nodeToParas(child, outlineItems))
          }
        })
      })
      break
    }

    // ── Imagen ───────────────────────────────────────────────────────────────
    case 'image': {
      const src = node.attrs?.src
      if (src?.startsWith('data:image')) {
        paras.push(new Paragraph({
          children: [new ImageRun({
            data: base64ToUint8Array(src.split(',')[1]),
            transformation: { width: 480, height: 280 },
          })],
          spacing: { before: 160, after: 160 },
        }))
      }
      break
    }

    default: break
  }

  return paras
}

// ── Obtener título del sermón ─────────────────────────────────────────────────
function getTitle(json) {
  const h1 = json?.content?.find(n => n.type === 'heading' && n.attrs?.level === 1)
  if (h1) {
    const t = extractText(h1).trim()
    if (t) return t.replace(/[<>:"/\\|?*]/g, '').trim().slice(0, 60)
  }
  return 'sermon'
}

// ── Mapa USFM → nombre español ────────────────────────────────────────────────
const NOTES_USFM_TO_NAME = {
  GEN:'Génesis',EXO:'Éxodo',LEV:'Levítico',NUM:'Números',DEU:'Deuteronomio',
  JOS:'Josué',JDG:'Jueces',RUT:'Rut','1SA':'1 Samuel','2SA':'2 Samuel',
  '1KI':'1 Reyes','2KI':'2 Reyes','1CH':'1 Crónicas','2CH':'2 Crónicas',
  EZR:'Esdras',NEH:'Nehemías',EST:'Ester',JOB:'Job',PSA:'Salmos',
  PRO:'Proverbios',ECC:'Eclesiastés',SNG:'Cantares',ISA:'Isaías',
  JER:'Jeremías',LAM:'Lamentaciones',EZK:'Ezequiel',DAN:'Daniel',
  HOS:'Oseas',JOL:'Joel',AMO:'Amós',OBA:'Abdías',JON:'Jonás',
  MIC:'Miqueas',NAM:'Nahúm',HAB:'Habacuc',ZEP:'Sofonías',HAG:'Hageo',
  ZEC:'Zacarías',MAL:'Malaquías',MAT:'Mateo',MRK:'Marcos',LUK:'Lucas',
  JHN:'Juan',ACT:'Hechos',ROM:'Romanos','1CO':'1 Corintios','2CO':'2 Corintios',
  GAL:'Gálatas',EPH:'Efesios',PHP:'Filipenses',COL:'Colosenses',
  '1TH':'1 Tesalonicenses','2TH':'2 Tesalonicenses','1TI':'1 Timoteo',
  '2TI':'2 Timoteo',TIT:'Tito',PHM:'Filemón',HEB:'Hebreos',JAS:'Santiago',
  '1PE':'1 Pedro','2PE':'2 Pedro','1JN':'1 Juan','2JN':'2 Juan','3JN':'3 Juan',
  JUD:'Judas',REV:'Apocalipsis',
}

// ── Exportar notas a Word ─────────────────────────────────────────────────────
export async function exportNotesToWord(notes, translationFile, includeVerses) {
  // Cargar biblia si el usuario quiere incluir versículos
  let bible = null
  if (includeVerses && translationFile) {
    try {
      const res = await fetch(translationFile)
      bible = await res.json()
    } catch { /* continúa sin versículos si falla */ }
  }

  const paras = []
  const dateStr = new Date().toLocaleDateString('es-AR', { day: '2-digit', month: 'long', year: 'numeric' })

  // Título
  paras.push(new Paragraph({
    children: [new TextRun({ text: 'Mis Notas Bíblicas', bold: true, size: 48, color: '1a1a1a' })],
    spacing: { before: 0, after: 100 },
  }))
  paras.push(new Paragraph({
    children: [new TextRun({ text: dateStr, italics: true, size: 20, color: '6b7280' })],
    spacing: { before: 0, after: 480 },
  }))

  for (const note of notes) {
    const bookName = NOTES_USFM_TO_NAME[note.book_usfm] || note.book_usfm
    const ref = note.verse_start === note.verse_end
      ? `${bookName} ${note.chapter}:${note.verse_start}`
      : `${bookName} ${note.chapter}:${note.verse_start}-${note.verse_end}`

    // Referencia
    paras.push(new Paragraph({
      children: [new TextRun({ text: ref, bold: true, size: 26, color: '2563eb' })],
      spacing: { before: 320, after: 80 },
      border: { bottom: { style: 'single', size: 4, color: 'e5e7eb' } },
    }))

    // Texto del versículo (opcional)
    if (includeVerses && bible) {
      const parts = []
      for (let v = note.verse_start; v <= note.verse_end; v++) {
        const t = bible?.[note.book_usfm]?.[String(note.chapter)]?.[String(v)]
        if (t) parts.push(note.verse_start === note.verse_end ? t : `[${v}] ${t}`)
      }
      if (parts.length > 0) {
        paras.push(new Paragraph({
          children: [new TextRun({ text: parts.join(' '), italics: true, size: 22, color: '374151' })],
          indent: { left: 500 },
          spacing: { before: 80, after: 80 },
          line: 320,
        }))
      }
    }

    // Texto de la nota
    paras.push(new Paragraph({
      children: [new TextRun({ text: note.text, size: 22 })],
      spacing: { before: 80, after: 100 },
      line: 320,
    }))
  }

  const doc = new Document({ sections: [{ children: paras }] })
  const blob = await Packer.toBlob(doc)
  const fecha = new Date().toISOString().split('T')[0]
  saveAs(blob, `notas-biblicas-${fecha}.docx`)
}

// ── Construye el Document de docx a partir del JSON del sermón — compartido
// entre la exportación individual (vía editor vivo) y el respaldo masivo
// (vía JSON crudo de Supabase, sin editor) ────────────────────────────────
function buildSermonDocument(json) {
  const outlineItems = []
  const sermonParas  = []

  ;(json.content || []).forEach(node => {
    sermonParas.push(...nodeToParas(node, outlineItems))
  })

  const outlinePage = [
    new Paragraph({
      children: [new TextRun({ text: 'Bosquejo del Sermón', bold: true, size: 40 })],
      spacing: { before: 0, after: 300 },
    }),
    ...outlineItems,
  ]

  return new Document({
    sections: [
      { children: sermonParas },
      { children: outlinePage },
    ],
  })
}

// ── Exportar sermón a Word ────────────────────────────────────────────────────
export async function exportToWord(editor) {
  if (!editor) { notify('No hay editor disponible', { type: 'error' }); return }

  const json = editor.getJSON()
  const doc  = buildSermonDocument(json)
  const blob = await Packer.toBlob(doc)
  saveAs(blob, `${getTitle(json)}.docx`)
}

/**
 * Genera el .docx de un sermón a partir de su JSON crudo (tal como viene
 * de Supabase), sin necesitar un editor TipTap vivo — y devuelve el Blob
 * en vez de descargarlo directo. Pensado para el respaldo masivo (zip con
 * todos los sermones), donde no hay un editor abierto por cada uno.
 */
export async function sermonJsonToDocxBlob(json) {
  const doc = buildSermonDocument(json)
  return Packer.toBlob(doc)
}

// Se reexporta para poder nombrar los archivos del zip con el mismo
// criterio que usa la exportación individual (título del H1, sin
// caracteres inválidos, máximo 60 caracteres).
export { getTitle }

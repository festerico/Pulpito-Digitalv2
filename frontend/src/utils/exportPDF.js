import { notify } from '../lib/dialogs'
import jsPDF from 'jspdf'

export function exportToPDF(editor) {
  if (!editor) { notify('No hay editor disponible', { type: 'error' }); return }

  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' })

  const marginLeft = 22
  const marginTop  = 28
  const marginRight= 22
  const pageWidth  = doc.internal.pageSize.getWidth()
  const pageHeight = doc.internal.pageSize.getHeight()
  const contentW   = pageWidth - marginLeft - marginRight

  let y = marginTop

  // ── Helpers ────────────────────────────────────────────────────────────────

  function checkPage(needed = 10) {
    if (y + needed > pageHeight - 20) {
      doc.addPage(); y = marginTop
    }
  }

  function lh(fs) { return fs * 0.45 } // line height en mm

  function writeText(text, {
    fontSize = 11, bold = false, italic = false,
    indent = 0, color = [30, 30, 30], after = 4, align = 'left'
  } = {}) {
    if (!text?.trim()) return
    doc.setFontSize(fontSize)
    doc.setFont('helvetica',
      bold && italic ? 'bolditalic' : bold ? 'bold' : italic ? 'italic' : 'normal')
    doc.setTextColor(...color)
    const maxW = contentW - indent
    const lines = doc.splitTextToSize(text, maxW)
    lines.forEach(line => {
      checkPage(lh(fontSize) + 1)
      if (align === 'center') {
        doc.text(line, marginLeft + indent + maxW / 2, y, { align: 'center' })
      } else if (align === 'right') {
        doc.text(line, marginLeft + indent + maxW, y, { align: 'right' })
      } else if (align === 'justify') {
        doc.text(line, marginLeft + indent, y, { align: 'justify', maxWidth: maxW })
      } else {
        doc.text(line, marginLeft + indent, y)
      }
      y += lh(fontSize)
    })
    y += after
  }

  // ── Extrae texto plano de un nodo ─────────────────────────────────────────
  function extractText(node) {
    if (!node) return ''
    if (node.text !== undefined) return node.text
    return (node.content || []).map(extractText).join('')
  }

  // ── Segmenta contenido de un párrafo por hardBreaks ───────────────────────
  // Devuelve array de { text, bold, italic }
  function segmentParagraph(paraNode) {
    const segments = []
    let current = []

    const flush = () => {
      if (!current.length) return
      const text = current.map(n => n.text || '').join('')
      const bold   = current.some(n => n.marks?.some(m => m.type === 'bold'))
      const italic = current.some(n => n.marks?.some(m => m.type === 'italic'))
      if (text) segments.push({ text, bold, italic })
      current = []
    }

    ;(paraNode.content || []).forEach(n => {
      if (n.type === 'hardBreak') { flush() }
      else { current.push(n) }
    })
    flush()
    return segments
  }

  // ── Marcador de viñeta según el estilo de la lista ────────────────────────
  // La fuente estándar de jsPDF (helvetica/WinAnsi) no tiene → ni ◆, así que
  // los marcadores se dibujan como formas vectoriales en vez de texto.
  function drawBullet(style, x, baseY) {
    const cy = baseY - 1.2   // centro vertical aproximado de la letra
    doc.setDrawColor(30, 30, 30)
    doc.setFillColor(30, 30, 30)
    doc.setLineWidth(0.3)
    switch (style) {
      case 'dash':
        doc.line(x, cy, x + 2.4, cy)
        break
      case 'arrow':
        doc.line(x, cy, x + 2.4, cy)
        doc.triangle(x + 3.4, cy, x + 1.9, cy - 1, x + 1.9, cy + 1, 'F')
        break
      case 'diamond': {
        const mx = x + 1.2, r = 1.2
        doc.triangle(mx - r, cy, mx, cy - r, mx + r, cy, 'F')
        doc.triangle(mx - r, cy, mx, cy + r, mx + r, cy, 'F')
        break
      }
      default:
        doc.setFont('helvetica', 'normal')
        doc.text('•', x, baseY)
    }
  }

  // ── Procesar nodos del documento ──────────────────────────────────────────

  function processNode(node) {
    if (!node) return

    switch (node.type) {

      // ── Títulos ────────────────────────────────────────────────────────────
      case 'heading': {
        const level = node.attrs?.level ?? 1
        const fs    = level === 1 ? 20 : level === 2 ? 15 : 12
        const text  = extractText(node)
        if (!text.trim()) break
        checkPage(fs * 0.6 + 10)
        y += level === 1 ? 6 : level === 2 ? 4 : 2
        writeText(text, {
          fontSize: fs, bold: true,
          color: [20, 20, 20],
          after: level === 1 ? 6 : 4,
          align: node.attrs?.textAlign || 'left',
        })
        if (level === 1) {
          doc.setDrawColor(180, 180, 180)
          doc.setLineWidth(0.3)
          doc.line(marginLeft, y - 2, marginLeft + contentW, y - 2)
          y += 2
        }
        break
      }

      // ── Párrafos ───────────────────────────────────────────────────────────
      case 'paragraph': {
        const segs = segmentParagraph(node)
        if (!segs.length || !segs.map(s => s.text).join('').trim()) {
          y += 3; break
        }
        const align = node.attrs?.textAlign || 'left'
        segs.forEach(seg => {
          writeText(seg.text, {
            bold: seg.bold, italic: seg.italic,
            color: [30, 30, 30], after: 2, align,
          })
        })
        y += 2
        break
      }

      // ── Blockquote (versículos) ────────────────────────────────────────────
      // IMPORTANTE: dibujar borde DESPUÉS del texto para no superponerlo
      case 'blockquote': {
        y += 3

        ;(node.content || []).forEach(inner => {
          if (inner.type !== 'paragraph') return
          const segs = segmentParagraph(inner)
          segs.forEach((seg, i) => {
            if (!seg.text.trim()) return
            const isRef = i === segs.length - 1 && segs.length > 1
            writeText(seg.text, {
              fontSize: 10,
              bold:   seg.bold,
              italic: seg.italic || isRef,
              indent: 6,
              color:  isRef ? [90, 90, 120] : [50, 50, 70],
              after:  isRef ? 1 : 2,
            })
          })
        })

        y += 6
        break
      }

      // ── Lista no ordenada ──────────────────────────────────────────────────
      case 'bulletList': {
        const bulletStyle = node.attrs?.listStyle || 'disc'
        y += 2
        ;(node.content || []).forEach(item => {
          const text = (item.content || []).map(p => extractText(p)).join(' ')
          if (!text.trim()) return
          checkPage(lh(11) + 2)
          doc.setFontSize(11)
          doc.setFont('helvetica', 'normal')
          doc.setTextColor(30, 30, 30)
          // Bullet (según el estilo elegido en el editor)
          drawBullet(bulletStyle, marginLeft + 3, y)
          // Texto con wrap
          const lines = doc.splitTextToSize(text, contentW - 10)
          lines.forEach((line, i) => {
            if (i > 0) checkPage(lh(11))
            doc.text(line, marginLeft + 8, y + i * lh(11))
          })
          y += lines.length * lh(11) + 3
        })
        y += 2
        break
      }

      // ── Lista ordenada ─────────────────────────────────────────────────────
      case 'orderedList': {
        y += 2
        let num = 1
        ;(node.content || []).forEach(item => {
          const text = (item.content || []).map(p => extractText(p)).join(' ')
          if (!text.trim()) return
          checkPage(lh(11) + 2)
          doc.setFontSize(11)
          doc.setFont('helvetica', 'normal')
          doc.setTextColor(30, 30, 30)
          doc.text(`${num++}.`, marginLeft + 3, y)
          const lines = doc.splitTextToSize(text, contentW - 12)
          lines.forEach((line, i) => {
            if (i > 0) checkPage(lh(11))
            doc.text(line, marginLeft + 10, y + i * lh(11))
          })
          y += lines.length * lh(11) + 3
        })
        y += 2
        break
      }

      // ── Imagen ─────────────────────────────────────────────────────────────
      case 'image': {
        const src = node.attrs?.src
        if (src?.startsWith('data:image')) {
          checkPage(70)
          try {
            const fmt = src.includes('jpeg') || src.includes('jpg') ? 'JPEG' : 'PNG'
            doc.addImage(src, fmt, marginLeft, y, contentW, 70)
            y += 76
          } catch { /* ignorar imágenes corruptas */ }
        }
        break
      }

      default: break
    }
  }

  // ── Número de página ───────────────────────────────────────────────────────
  function addPageNumbers() {
    const total = doc.internal.getNumberOfPages()
    for (let i = 1; i <= total; i++) {
      doc.setPage(i)
      doc.setFontSize(8)
      doc.setFont('helvetica', 'normal')
      doc.setTextColor(160, 160, 160)
      doc.text(`${i} / ${total}`, pageWidth / 2, pageHeight - 10, { align: 'center' })
    }
  }

  // ── Título del sermón para el nombre del archivo ───────────────────────────
  function getTitle(json) {
    const h1 = json?.content?.find(n => n.type === 'heading' && n.attrs?.level === 1)
    if (h1) {
      const t = extractText(h1).trim()
      if (t) return t.replace(/[<>:"/\\|?*]/g, '').trim().slice(0, 60)
    }
    return 'sermon'
  }

  // ── Ejecutar ───────────────────────────────────────────────────────────────
  const json = editor.getJSON()
  json.content?.forEach(processNode)
  addPageNumbers()
  doc.save(`${getTitle(json)}.pdf`)
}

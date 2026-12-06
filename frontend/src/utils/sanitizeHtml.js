import DOMPurify from 'dompurify'

// Solo el marcado inline que usan los textos bíblicos (<strong> con el nº de
// versículo, <sup>, etc.). Todo lo demás (scripts, handlers on*, iframes,
// estilos…) se elimina.
const CONFIG = {
  ALLOWED_TAGS: ['b', 'strong', 'i', 'em', 'u', 'sup', 'sub', 'br', 'span', 'mark', 'small'],
  ALLOWED_ATTR: ['class'],
}

export function sanitizeHtml(html) {
  return DOMPurify.sanitize(String(html ?? ''), CONFIG)
}

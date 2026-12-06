// ── bible-search.worker.js ─────────────────────────────────────────────────
// Maneja búsqueda EXACTA y FUZZY en off-thread.
// Recibe: { bibles, query, usfmNames, usfmOrder }
// Devuelve: { found: [...], fuzzy: [...] }
//
// "found"  → coincidencias exactas (substring completo de la query)
// "fuzzy"  → resultados por score cuando no hay exactos
// ──────────────────────────────────────────────────────────────────────────

// ── Normalización ──────────────────────────────────────────────────────────
function normalize(s) {
  return s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
}

// ── Stopwords español ──────────────────────────────────────────────────────
const STOP_WORDS = new Set([
  'de','la','el','en','y','a','los','las','del','por','que','un','una',
  'con','se','su','al','es','mas','no','lo','si','como','para','pero',
  'o','este','esta','esto','son','fue','ha','le','te','me','mi','tu',
  'yo','ni','ya','sus','les','era','ser','han','hay','muy','tan','bien',
  'todo','toda','todos','todas','sobre','entre','cuando','donde','quien',
  'cual','cuales','este','aquel','aquella','dicho','dicha','ante','bajo',
  'sin','tras','hacia','hasta','desde','durante','mediante'
])

// ── Stemming liviano para español ──────────────────────────────────────────
// Recorta sufijos comunes para que "gracia" matchee "gracias", "gracioso", etc.
function stem(word) {
  if (word.length <= 4) return word
  const suffixes = [
    'aciones','amiento','imientos','imiento',
    'mente','ando','endo','aron','eron','aban','ian',
    'cion','sion','ado','ada','ados','adas',
    'ido','ida','idos','idas',
    'nte','ntes','dor','dora','dores',
    'es','os','as'
  ]
  for (const suf of suffixes) {
    if (word.endsWith(suf) && word.length - suf.length >= 3) {
      return word.slice(0, word.length - suf.length)
    }
  }
  return word
}

// ── Match de palabra con word-boundary aproximado ─────────────────────────
function wordMatches(normText, word) {
  // 1. Match exacto con word boundary
  try {
    const reExact = new RegExp(`\\b${word}\\b`)
    if (reExact.test(normText)) return true
  } catch { /* fallback */ }

  // 2. Match por raíz stemmed con word boundary
  const root = stem(word)
  if (root.length >= 3) {
    try {
      const reStem = new RegExp(`\\b${root}`)
      if (reStem.test(normText)) return true
    } catch {
      if (normText.includes(root)) return true
    }
  }
  return false
}

// ── Proximidad de palabras ─────────────────────────────────────────────────
// true si todas las palabras aparecen dentro de una ventana de N tokens
function wordsAreProximate(normText, words, windowSize) {
  if (words.length < 2) return false
  const tokens = normText.split(/\s+/)
  const positions = words.map(w => {
    const root = stem(w)
    const pos = []
    tokens.forEach((t, i) => {
      try { if (new RegExp(`^${root}`).test(t)) pos.push(i) } catch { if (t.includes(root)) pos.push(i) }
    })
    return pos
  })
  if (positions.some(p => p.length === 0)) return false
  function check(idx, chosen) {
    if (idx === positions.length) {
      return Math.max(...chosen) - Math.min(...chosen) < windowSize
    }
    for (const pos of positions[idx]) {
      if (check(idx + 1, [...chosen, pos])) return true
    }
    return false
  }
  return check(0, [])
}

// ── Búsqueda exacta ────────────────────────────────────────────────────────
function searchExact(bibles, query, usfmNames, usfmOrder) {
  const normQ = normalize(query)
  const found = []
  for (const bible of bibles) {
    for (const usfm of usfmOrder) {
      const bookData = bible.data[usfm]
      if (!bookData) continue
      const bookName = usfmNames[usfm] || usfm
      for (const [chap, verses] of Object.entries(bookData)) {
        for (const [verse, rawText] of Object.entries(verses)) {
          const clean = rawText.replace(/<[^>]*>/g, '')
          if (normalize(clean).includes(normQ)) {
            found.push({
              trans: bible.key, usfm, bookName,
              chapter: chap, verse, text: clean,
              ref: `${bookName} ${chap}:${verse}`,
              grupo: bible.key,
            })
          }
        }
      }
    }
  }
  return found
}

// ── Búsqueda fuzzy mejorada ────────────────────────────────────────────────
function searchFuzzy(bibles, query, usfmNames, usfmOrder) {
  const normQ = normalize(query)
  const words = normQ.split(/\s+/).filter(w => w.length > 2 && !STOP_WORDS.has(w))
  if (words.length === 0) return []

  const MAX_RESULTS  = 30
  const MIN_WORD_HIT = Math.max(1, Math.ceil(words.length * 0.5))

  // Map ref → mejor entry entre todas las traducciones
  const byRef = new Map()

  for (const bible of bibles) {
    for (const usfm of usfmOrder) {
      const bookData = bible.data[usfm]
      if (!bookData) continue
      const bookName = usfmNames[usfm] || usfm

      for (const [chap, verses] of Object.entries(bookData)) {
        for (const [verse, rawText] of Object.entries(verses)) {
          const clean = rawText.replace(/<[^>]*>/g, '')
          const norm  = normalize(clean)

          let wordHits = 0
          const matched = []
          for (const w of words) {
            if (wordMatches(norm, w)) { wordHits++; matched.push(w) }
          }

          if (wordHits < MIN_WORD_HIT) continue

          let score = wordHits

          // Bonus: todas las palabras presentes
          if (wordHits === words.length) {
            score += 3
            if (clean.length < 100) score += 3
            else if (clean.length < 160) score += 1
          }

          // Bonus fuerte: frase completa en orden (substring exacto normalizado)
          if (words.length > 1 && norm.includes(words.join(' '))) score += 5

          // Bonus: palabras próximas (ventana de 12 tokens)
          if (words.length > 1 && wordsAreProximate(norm, words, 12)) score += 2

          // Penalización: versículos muy largos
          if (clean.length > 350) score -= 2
          else if (clean.length > 250) score -= 1

          const ref = `${bookName} ${chap}:${verse}`
          const entry = {
            score, matchedWords: matched,
            trans: bible.key, usfm, bookName,
            chapter: chap, verse, text: clean, ref,
            grupo: 'Similar',
          }

          // Conservar solo el de mayor score por ref (mejor traducción para esa cita)
          const prev = byRef.get(ref)
          if (!prev || entry.score > prev.score) {
            byRef.set(ref, entry)
          }
        }
      }
    }
  }

  return Array.from(byRef.values())
    .sort((a, b) => b.score - a.score)
    .slice(0, MAX_RESULTS)
}

// ── Entry point ────────────────────────────────────────────────────────────
self.onmessage = function (e) {
  const { bibles, query, usfmNames, usfmOrder } = e.data
  const found = searchExact(bibles, query, usfmNames, usfmOrder)
  const fuzzy = found.length === 0
    ? searchFuzzy(bibles, query, usfmNames, usfmOrder)
    : []
  self.postMessage({ found, fuzzy })
}

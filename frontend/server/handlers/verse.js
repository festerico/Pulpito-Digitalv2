import axios from 'axios'
import { BOOK_MAP, NBLA_ID } from '../lib/bible.js'

/**
 * ── GET /api/verse?ref=Jn+3:16 o Jn+3:2-6 ─────────────────────────────
 */
export default async function verse(req, res) {
  const { url } = req
  const rawRef = new URL(url, 'http://localhost').searchParams.get('ref') || ''
  const rangeMatch = rawRef.match(/^(.+?)\s+(\d+):(\d+)-(\d+)$/)
  const singleMatch = rawRef.match(/^(.+?)\s+(\d+):(\d+)$/)
  const match = rangeMatch || singleMatch
  if (!match) return res.status(400).json({ error: 'Referencia inválida' })

  const bookKey = match[1].toLowerCase().trim()
  const chapter = match[2]
  const verseStart = parseInt(match[3])
  const verseEnd = rangeMatch ? parseInt(match[4]) : verseStart
  const usfm = BOOK_MAP[bookKey]
  if (!usfm) return res.status(400).json({ error: `Libro no reconocido: ${match[1]}` })

  try {
    if (verseStart === verseEnd) {
      const verseId = `${usfm}.${chapter}.${verseStart}`
      const response = await axios.get(`https://rest.api.bible/v1/bibles/${NBLA_ID}/verses/${verseId}`, {
        headers: { 'api-key': process.env.BIBLE_API_KEY },
        params: {
          'content-type': 'text',
          'include-verse-numbers': 'false',
          'include-titles': 'false',
          'include-chapter-numbers': 'false',
        },
      })
      const text = response.data?.data?.content?.replace(/¶\s*/g, '').trim() || ''
      return res.json({ text, reference: rawRef })
    } else {
      const passageId = `${usfm}.${chapter}.${verseStart}-${usfm}.${chapter}.${verseEnd}`
      const response = await axios.get(`https://rest.api.bible/v1/bibles/${NBLA_ID}/passages/${passageId}`, {
        headers: { 'api-key': process.env.BIBLE_API_KEY },
        params: {
          'content-type': 'text',
          'include-verse-numbers': 'true',
          'include-titles': 'false',
          'include-chapter-numbers': 'false',
        },
      })
      const raw = response.data?.data?.content || ''
      const text = raw
        .replace(/¶\s*/g, '')
        .replace(/\[(\d+)\]/g, '($1) ')
        .trim()
      return res.json({ text, reference: rawRef })
    }
  } catch (err) {
    console.error(err?.response?.data || err.message)
    return res.status(500).json({ error: 'Versículo no encontrado' })
  }
}

import axios from 'axios'
import { parseVerses } from '../lib/bible.js'

export default async function bibleChapter(req, res) {
  const bibleMatch = req.url.match(/^\/api\/bible\/([^/]+)\/([^/]+)\/([^/?]+)/)
  if (!bibleMatch) return res.status(404).json({ error: 'Ruta no encontrada' })
  const [, bibleId, book, chapter] = bibleMatch
  if (![bibleId, book, chapter].every((p) => /^[A-Za-z0-9._-]{1,40}$/.test(p)))
    return res.status(400).json({ error: 'Parámetros inválidos' })
  const passageId = `${book}.${chapter}`
  try {
    const response = await axios.get(`https://rest.api.bible/v1/bibles/${bibleId}/passages/${passageId}`, {
      headers: { 'api-key': process.env.BIBLE_API_KEY },
      params: {
        'content-type': 'text',
        'include-verse-numbers': 'true',
        'include-titles': 'false',
        'include-chapter-numbers': 'false',
      },
    })
    const content = response.data?.data?.content || ''
    const verses = parseVerses(content)
    return res.json({ verses })
  } catch (err) {
    console.error(err?.response?.data || err.message)
    return res.status(500).json({ error: 'Error cargando Biblia' })
  }
}

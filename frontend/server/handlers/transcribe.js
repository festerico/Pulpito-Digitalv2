import { client } from '../lib/groq.js'
import { punctuateTranscript } from '../lib/punctuate.js'

// Vercel limita el body a ~4.5 MB; base64 infla un 33 %.
const MAX_AUDIO_BASE64 = 4_000_000

/**
 * ── POST /api/transcribe ────────────────────────────────────────────────────
 * Recibe audio WebM en base64, transcribe con Groq Whisper y luego corrige
 * los comandos de puntuación dictados en voz alta (ver punctuateTranscript).
 */
export default async function transcribe(req, res) {
  const { audioBase64, mimeType = 'audio/webm' } = req.body
  if (!audioBase64) return res.status(400).json({ error: 'Falta audioBase64' })
  if (typeof audioBase64 !== 'string' || audioBase64.length > MAX_AUDIO_BASE64)
    return res.status(413).json({ error: 'Audio demasiado grande' })
  if (typeof mimeType !== 'string' || !/^audio\/[\w.+-]+(;.*)?$/.test(mimeType))
    return res.status(400).json({ error: 'Tipo de audio inválido' })

  try {
    // Convertir base64 a Buffer y crear un File para la API de Groq
    const buffer = Buffer.from(audioBase64, 'base64')
    const blob = new Blob([buffer], { type: mimeType })
    const file = new File([blob], 'audio.webm', { type: mimeType })

    const transcription = await client.audio.transcriptions.create({
      file,
      model: 'whisper-large-v3-turbo',
      language: 'es',
      prompt:
        'Transcripción de un sermón cristiano en español. Pueden aparecer términos bíblicos, nombres propios hebreos o griegos, y vocabulario teológico.',
    })

    const rawText = transcription.text?.trim() || ''
    const text = await punctuateTranscript(rawText)

    return res.json({ text })
  } catch (err) {
    console.error('[/api/transcribe]', err)
    return res.status(500).json({ error: 'Error transcribiendo audio' })
  }
}

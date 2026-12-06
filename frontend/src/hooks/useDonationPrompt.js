import { useState, useEffect } from 'react'
import { supabase } from '../lib/supabase'

const MINUTES_BEFORE_FIRST_PROMPT = 15
const DAYS_BETWEEN_PROMPTS        = 60

export function useDonationPrompt(userId) {
  const [showPrompt, setShowPrompt] = useState(false)

  useEffect(() => {
    if (!userId) return

    async function check() {
      const { data, error } = await supabase
        .from('profiles')
        .select('first_used_at, donation_prompt_last_shown, has_donated')
        .eq('id', userId)
        .single()

      if (error || data?.has_donated) return

      const now = new Date()

      // ── Registrar primera vez de uso ──────────────────────────────────────
      if (!data?.first_used_at) {
        await supabase
          .from('profiles')
          .update({ first_used_at: now.toISOString() })
          .eq('id', userId)
        return // recién empieza a contar, no mostrar todavía
      }

      // ── Verificar si pasaron los 15 minutos iniciales ─────────────────────
      const minutesSinceFirst =
        (now - new Date(data.first_used_at)) / (1000 * 60)

      if (minutesSinceFirst < MINUTES_BEFORE_FIRST_PROMPT) return

      // ── Verificar si pasaron los 60 días desde el último prompt ───────────
      const last = data?.donation_prompt_last_shown
      const daysSinceLast = last
        ? (now - new Date(last)) / (1000 * 60 * 60 * 24)
        : Infinity

      if (daysSinceLast >= DAYS_BETWEEN_PROMPTS) {
        setShowPrompt(true)
        await supabase
          .from('profiles')
          .update({ donation_prompt_last_shown: now.toISOString() })
          .eq('id', userId)
      }
    }

    check()
  }, [userId])

  async function markAsDonated() {
    if (!userId) return
    await supabase
      .from('profiles')
      .update({ has_donated: true })
      .eq('id', userId)
    setShowPrompt(false)
  }

  return { showPrompt, setShowPrompt, markAsDonated }
}

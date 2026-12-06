import { useEffect, useRef, useState, useCallback } from 'react'
import { supabase } from '../lib/supabase'

const BROADCAST_EVENT = 'content-update'

/**
 * Sincroniza el contenido del sermón entre dispositivos usando un canal
 * Broadcast de Supabase Realtime (no toca la tabla `sermons`, no requiere
 * SQL ni RLS adicional — solo mensajería cliente-a-cliente).
 *
 * Uso en SermonEditor.jsx:
 *   const { broadcastUpdate, remoteUpdate, clearRemoteUpdate } = useSermonRealtimeSync(sermonId)
 *
 *   // al tipear (debounced):
 *   broadcastUpdate(editor.getJSON())
 *
 *   // al recibir:
 *   useEffect(() => {
 *     if (!remoteUpdate) return
 *     // aplicar o mostrar banner de conflicto, luego clearRemoteUpdate()
 *   }, [remoteUpdate])
 */
export function useSermonRealtimeSync(sermonId) {
  const deviceIdRef = useRef(
    typeof crypto !== 'undefined' && crypto.randomUUID
      ? crypto.randomUUID()
      : `dev-${Date.now()}-${Math.random().toString(16).slice(2)}`
  )
  const channelRef = useRef(null)
  const [remoteUpdate, setRemoteUpdate] = useState(null) // { content, updatedAt, deviceId }
  const [connected, setConnected] = useState(false)

  useEffect(() => {
    setRemoteUpdate(null)
    setConnected(false)

    if (!sermonId) {
      channelRef.current = null
      return
    }

    const channel = supabase.channel(`sermon-sync-${sermonId}`, {
      config: { broadcast: { self: false, ack: false } },
    })

    channel
      .on('broadcast', { event: BROADCAST_EVENT }, ({ payload }) => {
        if (!payload || payload.deviceId === deviceIdRef.current) return
        setRemoteUpdate(payload)
      })
      .subscribe((status) => {
        setConnected(status === 'SUBSCRIBED')
      })

    channelRef.current = channel

    return () => {
      supabase.removeChannel(channel)
      channelRef.current = null
    }
  }, [sermonId])

  const broadcastUpdate = useCallback((content) => {
    if (!channelRef.current) return
    channelRef.current.send({
      type: 'broadcast',
      event: BROADCAST_EVENT,
      payload: {
        deviceId: deviceIdRef.current,
        content,
        updatedAt: Date.now(),
      },
    })
  }, [])

  const clearRemoteUpdate = useCallback(() => setRemoteUpdate(null), [])

  return { broadcastUpdate, remoteUpdate, clearRemoteUpdate, connected }
}

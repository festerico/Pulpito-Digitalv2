import { createContext, useContext, useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'

const AuthContext = createContext(null)

function getCachedUser() {
  try { return JSON.parse(localStorage.getItem('cached-user') || 'null') }
  catch { return null }
}

export function AuthProvider({ children }) {
  const [user, setUser]       = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    // Timeout de seguridad — si después de 4s no hay respuesta (offline),
    // usar el usuario cacheado y desbloquear la app
    const timeout = setTimeout(() => {
      if (loading) {
        const cached = getCachedUser()
        setUser(cached)
        setLoading(false)
      }
    }, 4000)

    // Sesión activa al montar
    supabase.auth.getSession()
      .then(({ data: { session } }) => {
        clearTimeout(timeout)
        const u = session?.user ?? null
        setUser(u)
        // Cachear para uso offline
        if (u) localStorage.setItem('cached-user', JSON.stringify({ id: u.id, email: u.email }))
        setLoading(false)
      })
      .catch(() => {
        // Error de red — usar caché
        clearTimeout(timeout)
        setUser(getCachedUser())
        setLoading(false)
      })

    // Escuchar cambios de auth (login / logout / token refresh)
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (_event, session) => {
        const u = session?.user ?? null

        // Si el evento nos deja sin sesión mientras estamos offline, no lo
        // tratamos como logout real: no hay forma de confirmarlo sin red
        // (puede ser simplemente que falló la renovación automática del
        // token por falta de conexión, típico si alguien está predicando
        // sin señal). Sin esto, un fallo de renovación en segundo plano
        // expulsaba a la persona a la pantalla de login en medio de una
        // predicación en pantalla completa. Mantenemos el usuario cacheado
        // hasta que vuelva la conexión y se pueda confirmar de verdad.
        if (!u && !navigator.onLine) return

        setUser(u)
        if (u) localStorage.setItem('cached-user', JSON.stringify({ id: u.id, email: u.email }))
        if (_event === 'SIGNED_OUT' && navigator.onLine) localStorage.removeItem('cached-user')
      }
    )

    return () => {
      clearTimeout(timeout)
      subscription.unsubscribe()
    }
  }, [])

  return (
    <AuthContext.Provider value={{ user, loading }}>
      {children}
    </AuthContext.Provider>
  )
}

export const useAuth = () => {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth debe usarse dentro de <AuthProvider>')
  return ctx
}


import { useState } from 'react'
import { supabase } from '../lib/supabase'

// ── Icono libro para el logo ──────────────────────────────────────────────────
const IconBook = () => (
  <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor"
    strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/>
    <path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/>
  </svg>
)

// ─────────────────────────────────────────────────────────────────────────────

export default function AuthScreen() {
  const [mode, setMode]       = useState('login')   // 'login' | 'register' | 'forgot'
  const [email, setEmail]     = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [message, setMessage] = useState(null)      // { type: 'error'|'success', text }

  const clearMsg = () => setMessage(null)

  async function handleLogin(e) {
    e.preventDefault()
    setLoading(true); clearMsg()
    const { error } = await supabase.auth.signInWithPassword({ email, password })
    if (error) setMessage({ type: 'error', text: error.message })
    setLoading(false)
  }

  async function handleRegister(e) {
    e.preventDefault()
    if (password.length < 6) {
      setMessage({ type: 'error', text: 'La contraseña debe tener al menos 6 caracteres.' })
      return
    }
    setLoading(true); clearMsg()
    const { error } = await supabase.auth.signUp({ email, password })
    if (error) {
      setMessage({ type: 'error', text: error.message })
    } else {
      setMessage({ type: 'success', text: 'Revisá tu correo para confirmar tu cuenta.' })
    }
    setLoading(false)
  }

  async function handleForgot(e) {
    e.preventDefault()
    if (!email) { setMessage({ type: 'error', text: 'Ingresá tu email primero.' }); return }
    setLoading(true); clearMsg()
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: window.location.origin,
    })
    if (error) {
      setMessage({ type: 'error', text: error.message })
    } else {
      setMessage({ type: 'success', text: 'Te enviamos un link para restablecer tu contraseña.' })
    }
    setLoading(false)
  }

  const onSubmit = mode === 'login' ? handleLogin
    : mode === 'register' ? handleRegister
    : handleForgot

  const titles = {
    login:    { h: 'Púlpito Digital',         sub: 'Iniciá sesión y Accedé a tus sermones guardados' },
    register: { h: 'Crear cuenta',           sub: 'Empezá a guardar tus sermones en la nube' },
    forgot:   { h: 'Recuperar contraseña',   sub: 'Te enviamos un link a tu email' },
  }

  return (
    <div style={{
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      minHeight: '100vh', background: 'var(--bg-main)', padding: '1rem',
    }}>
      <div style={{
        width: '100%', maxWidth: 400,
        background: 'var(--bg-panel)',
        border: '1px solid var(--border)',
        borderRadius: 14,
        padding: '2rem 2rem 1.75rem',
        boxShadow: '0 16px 48px rgba(0,0,0,0.4)',
      }}>

        {/* Logo */}
        <div style={{ textAlign: 'center', marginBottom: '1.5rem' }}>
          <img src="/favicon.png" alt="Púlpito Digital" style={{
            width: 90, height: 90, objectFit: 'contain',
            marginBottom: '0.75rem', borderRadius: 18,
          }} />
          <h1 style={{
            margin: '0 0 4px', fontSize: '1.25rem', fontWeight: 700,
            color: 'var(--text)',
          }}>
            {titles[mode].h}
          </h1>
          <p style={{ margin: 0, fontSize: '0.82rem', color: 'var(--text-muted)' }}>
            {titles[mode].sub}
          </p>
        </div>

        {/* Mensaje de error / éxito */}
        {message && (
          <div style={{
            padding: '10px 14px', borderRadius: 8, marginBottom: '1rem',
            fontSize: '0.82rem', lineHeight: 1.5,
            background: message.type === 'error'
              ? 'rgba(239,68,68,0.1)' : 'rgba(34,197,94,0.1)',
            border: `1px solid ${message.type === 'error'
              ? 'rgba(239,68,68,0.3)' : 'rgba(34,197,94,0.3)'}`,
            color: message.type === 'error' ? 'var(--danger-soft)' : '#4ade80',
          }}>
            {message.text}
          </div>
        )}

        {/* Formulario */}
        <form onSubmit={onSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>

          <div>
            <label style={labelStyle}>Email</label>
            <input
              type="email"
              value={email}
              onChange={e => setEmail(e.target.value)}
              placeholder="tu@email.com"
              required
              autoComplete="email"
              style={inputStyle}
            />
          </div>

          {mode !== 'forgot' && (
            <div>
              <label style={labelStyle}>Contraseña</label>
              <input
                type="password"
                value={password}
                onChange={e => setPassword(e.target.value)}
                placeholder={mode === 'register' ? 'Mínimo 6 caracteres' : '••••••••'}
                required
                autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                style={inputStyle}
              />
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            style={{
              marginTop: '0.25rem',
              padding: '10px',
              background: loading ? 'var(--btn-bg)' : 'var(--accent)',
              border: 'none',
              borderRadius: 8,
              color: loading ? 'var(--text-muted)' : '#fff',
              fontSize: '0.9rem',
              fontWeight: 600,
              cursor: loading ? 'not-allowed' : 'pointer',
              transition: 'all 0.15s',
            }}
          >
            {loading ? 'Cargando...' : titles[mode].h}
          </button>

        </form>

        {/* Links de navegación entre modos */}
        <div style={{
          marginTop: '1.25rem',
          display: 'flex', flexDirection: 'column', gap: '6px',
          alignItems: 'center',
        }}>
          {mode === 'login' && <>
            <LinkBtn onClick={() => { setMode('forgot'); clearMsg() }}>
              ¿Olvidaste tu contraseña?
            </LinkBtn>
            <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
              ¿No tenés cuenta?{' '}
              <LinkBtn onClick={() => { setMode('register'); clearMsg() }}>
                Registrate
              </LinkBtn>
            </span>
          </>}

          {mode === 'register' && (
            <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
              ¿Ya tenés cuenta?{' '}
              <LinkBtn onClick={() => { setMode('login'); clearMsg() }}>
                Iniciá sesión
              </LinkBtn>
            </span>
          )}

          {mode === 'forgot' && (
            <LinkBtn onClick={() => { setMode('login'); clearMsg() }}>
              ← Volver al login
            </LinkBtn>
          )}
        </div>

      </div>
    </div>
  )
}

// ── Estilos compartidos ───────────────────────────────────────────────────────
const labelStyle = {
  display: 'block',
  fontSize: '0.75rem',
  fontWeight: 600,
  color: 'var(--text-muted)',
  marginBottom: '5px',
  letterSpacing: '0.04em',
}

const inputStyle = {
  width: '100%',
  padding: '9px 12px',
  background: 'var(--bg-main)',
  border: '1px solid var(--border)',
  borderRadius: 8,
  color: 'var(--text)',
  fontSize: '0.9rem',
  outline: 'none',
  transition: 'border-color 0.15s',
  boxSizing: 'border-box',
}

function LinkBtn({ onClick, children }) {
  return (
    <button
      type="button"
      onClick={onClick}
      style={{
        background: 'none', border: 'none', padding: 0,
        color: 'var(--accent)', fontSize: '0.78rem',
        cursor: 'pointer', textDecoration: 'underline',
        textUnderlineOffset: 2,
      }}
    >
      {children}
    </button>
  )
}

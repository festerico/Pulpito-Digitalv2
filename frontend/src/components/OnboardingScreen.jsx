import { useState } from 'react'
import { supabase } from '../lib/supabase'

const PAISES = [
  'Afghanistan','Albania','Algeria','Andorra','Angola','Antigua y Barbuda','Argentina',
  'Armenia','Australia','Austria','Azerbaiyán','Bahamas','Bahrein','Bangladesh','Barbados',
  'Bielorrusia','Bélgica','Belice','Benín','Bután','Bolivia','Bosnia y Herzegovina',
  'Botsuana','Brasil','Brunéi','Bulgaria','Burkina Faso','Burundi','Cabo Verde','Camboya',
  'Camerún','Canadá','Chad','Chile','China','Chipre','Colombia','Comoras','Congo',
  'Corea del Norte','Corea del Sur','Costa Rica','Costa de Marfil','Croacia','Cuba',
  'Dinamarca','Djibouti','Dominica','Ecuador','Egipto','El Salvador','Emiratos Árabes Unidos',
  'Eritrea','Eslovaquia','Eslovenia','España','Estados Unidos','Estonia','Etiopía','Fiji',
  'Filipinas','Finlandia','Francia','Gabón','Gambia','Georgia','Ghana','Granada','Grecia',
  'Guatemala','Guinea','Guinea-Bisáu','Guinea Ecuatorial','Guyana','Haití','Honduras',
  'Hungría','India','Indonesia','Irak','Irán','Irlanda','Islandia','Islas Marshall',
  'Islas Salomón','Israel','Italia','Jamaica','Japón','Jordania','Kazajistán','Kenia',
  'Kirguistán','Kiribati','Kuwait','Laos','Lesoto','Letonia','Líbano','Liberia','Libia',
  'Liechtenstein','Lituania','Luxemburgo','Macedonia del Norte','Madagascar','Malasia',
  'Malaui','Maldivas','Malí','Malta','Marruecos','Mauricio','Mauritania','México',
  'Micronesia','Moldavia','Mónaco','Mongolia','Montenegro','Mozambique','Myanmar','Namibia',
  'Nauru','Nepal','Nicaragua','Níger','Nigeria','Noruega','Nueva Zelanda','Omán','Países Bajos',
  'Pakistán','Palaos','Palestina','Panamá','Papúa Nueva Guinea','Paraguay','Perú','Polonia',
  'Portugal','Qatar','Reino Unido','República Centroafricana','República Checa',
  'República Democrática del Congo','República Dominicana','Ruanda','Rumanía','Rusia',
  'Samoa','San Cristóbal y Nieves','San Marino','San Vicente y las Granadinas','Santa Lucía',
  'Santo Tomé y Príncipe','Senegal','Serbia','Seychelles','Sierra Leona','Singapur',
  'Siria','Somalia','Sri Lanka','Suazilandia','Sudáfrica','Sudán','Sudán del Sur','Suecia',
  'Suiza','Surinam','Tailandia','Tanzania','Tayikistán','Timor Oriental','Togo','Tonga',
  'Trinidad y Tobago','Túnez','Turkmenistán','Turquía','Tuvalu','Ucrania','Uganda','Uruguay',
  'Uzbekistán','Vanuatu','Venezuela','Vietnam','Yemen','Yibuti','Zambia','Zimbabue',
]

const FUNCIONES = [
  'Pastor',
  'Diácono',
  'Anciano',
  'Laico',
  'Líder de jóvenes',
  'Líder de matrimonios',
  'Misionero',
  'Evangelista',
  'Líder de alabanza',
  'Maestro de niños',
  'Maestro de escuela bíblica',
  'Otro',
]

export default function OnboardingScreen({ user, onComplete }) {
  const [pais, setPais]               = useState('')
  const [edad, setEdad]               = useState('')
  const [funcion, setFuncion]         = useState('')
  const [funcionOtro, setFuncionOtro] = useState('')
  const [iglesia, setIglesia]         = useState('')
  const [denominacion, setDenominacion] = useState('')
  const [loading, setLoading]         = useState(false)
  const [error, setError]             = useState('')

  async function handleSubmit(e) {
    e.preventDefault()
    if (!pais)    { setError('Seleccioná tu país'); return }
    if (!edad)    { setError('Ingresá tu edad'); return }
    if (!funcion) { setError('Seleccioná tu función'); return }
    if (funcion === 'Otro' && !funcionOtro.trim()) {
      setError('Completá tu función'); return
    }
    if (!denominacion.trim()) { setError('Ingresá tu denominación'); return }

    setLoading(true)
    setError('')

    try {
      const { error: err } = await supabase.from('profiles').insert({
        id: user.id,
        pais,
        edad: edad ? parseInt(edad) : null,
        funcion: funcion === 'Otro' ? funcionOtro.trim() : funcion,
        iglesia: iglesia.trim() || null,
        denominacion: denominacion.trim() || null,
        onboarding_completo: true,
      })
      if (err) throw err
      onComplete()
    } catch (err) {
      console.error(err)
      setError('Error guardando perfil. Intentá de nuevo.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div style={{
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      minHeight: '100vh', background: 'var(--bg-main)', padding: '1rem',
    }}>
      <div style={{
        width: '100%', maxWidth: 460,
        background: 'var(--bg-panel)',
        border: '1px solid var(--border)',
        borderRadius: 14,
        padding: '2rem',
        boxShadow: '0 16px 48px rgba(0,0,0,0.4)',
      }}>

        {/* Logo */}
        <div style={{ textAlign: 'center', marginBottom: '1.5rem' }}>
          <div style={{
            display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
            width: 52, height: 52, borderRadius: 14,
            background: 'var(--accent)', color: '#fff',
            marginBottom: '0.75rem',
          }}>
            <img src="/favicon.png" alt="Púlpito Digital" style={{ width: 32, height: 32, objectFit: "contain" }} />
          </div>
          <h1 style={{ margin: '0 0 4px', fontSize: '1.2rem', fontWeight: 700, color: 'var(--text)' }}>
            ¡Bienvenido a Púlpito Digital!
          </h1>
          <p style={{ margin: 0, fontSize: '0.82rem', color: 'var(--text-muted)' }}>
            Contanos un poco sobre vos para personalizar tu experiencia
          </p>
        </div>

        {error && (
          <div style={{
            padding: '10px 14px', borderRadius: 8, marginBottom: '1rem',
            fontSize: '0.82rem', background: 'rgba(239,68,68,0.1)',
            border: '1px solid rgba(239,68,68,0.3)', color: 'var(--danger-soft)',
          }}>
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>

          {/* País */}
          <div>
            <label style={labelStyle}>País <span style={{ color: 'var(--danger-soft)' }}>*</span></label>
            <select value={pais} onChange={e => setPais(e.target.value)} style={inputStyle} required>
              <option value="">Seleccioná tu país...</option>
              {PAISES.map(p => <option key={p} value={p}>{p}</option>)}
            </select>
          </div>

          {/* Edad */}
          <div>
            <label style={labelStyle}>Edad <span style={{ color: 'var(--danger-soft)' }}>*</span></label>
            <input
              type="number" min="16" max="120"
              value={edad} onChange={e => setEdad(e.target.value)}
              placeholder="Tu edad"
              style={inputStyle}
            />
          </div>

          {/* Función */}
          <div>
            <label style={labelStyle}>Función en el ministerio <span style={{ color: 'var(--danger-soft)' }}>*</span></label>
            <select value={funcion} onChange={e => setFuncion(e.target.value)} style={inputStyle} required>
              <option value="">Seleccioná tu función...</option>
              {FUNCIONES.map(f => <option key={f} value={f}>{f}</option>)}
            </select>
          </div>

          {/* Función personalizada si eligió "Otro" */}
          {funcion === 'Otro' && (
            <div>
              <label style={labelStyle}>Especificá tu función <span style={{ color: 'var(--danger-soft)' }}>*</span></label>
              <input
                type="text"
                value={funcionOtro}
                onChange={e => setFuncionOtro(e.target.value)}
                placeholder="Ej: Coordinador de células..."
                style={inputStyle}
              />
            </div>
          )}

          {/* Iglesia */}
          <div>
            <label style={labelStyle}>Nombre de tu iglesia</label>
            <input
              type="text"
              value={iglesia}
              onChange={e => setIglesia(e.target.value)}
              placeholder="Ej: Iglesia Bautista Central..."
              style={inputStyle}
            />
          </div>

          {/* Denominación */}
          <div>
            <label style={labelStyle}>Denominación <span style={{ color: 'var(--danger-soft)' }}>*</span></label>
            <input
              type="text"
              value={denominacion}
              onChange={e => setDenominacion(e.target.value)}
              placeholder="Ej: Bautista, Presbiteriana, Pentecostal..."
              style={inputStyle}
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            style={{
              marginTop: '0.5rem',
              padding: '11px',
              background: loading ? 'var(--btn-bg)' : 'var(--accent)',
              border: 'none', borderRadius: 8,
              color: loading ? 'var(--text-muted)' : '#fff',
              fontSize: '0.9rem', fontWeight: 600,
              cursor: loading ? 'not-allowed' : 'pointer',
              transition: 'all 0.15s',
            }}
          >
            {loading ? 'Guardando...' : 'Comenzar →'}
          </button>

        </form>
      </div>
    </div>
  )
}

const labelStyle = {
  display: 'block', fontSize: '0.75rem', fontWeight: 600,
  color: 'var(--text-muted)', marginBottom: '5px', letterSpacing: '0.04em',
}

const inputStyle = {
  width: '100%', padding: '9px 12px',
  background: 'var(--bg-main)', border: '1px solid var(--border)',
  borderRadius: 8, color: 'var(--text)', fontSize: '0.88rem',
  outline: 'none', transition: 'border-color 0.15s', boxSizing: 'border-box',
}

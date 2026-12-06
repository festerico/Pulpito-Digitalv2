import { useDialog } from '../hooks/useDialog'
import { useState, useEffect } from 'react'

const KO_FI_URL = 'https://ko-fi.com/pulpitodigital'
const MP_URL     = 'https://link.mercadopago.com.ar/pulpitodigital'

function AliasRow({ label, alias }) {
  const [copied, setCopied] = useState(false)

  function copy() {
    navigator.clipboard.writeText(alias).then(() => {
      setCopied(true)
      setTimeout(() => setCopied(false), 1800)
    })
  }

  return (
    <div className="donation-alias-row">
      <span className="donation-alias-label">{label}</span>
      <span className="donation-alias-text">{alias}</span>
      <button className="donation-alias-copy" onClick={copy} title="Copiar alias">
        {copied ? '✓' : '⎘'}
      </button>
    </div>
  )
}

export default function DonationPrompt({ onClose, onDonated }) {
  const dialogRef = useDialog({ onClose, label: 'Colaborar con Púlpito Digital' })
  useEffect(() => {
    const handler = (e) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [onClose])

  return (
    <div className="donation-overlay" onClick={onClose}>
      <div ref={dialogRef} className="donation-modal" onClick={(e) => e.stopPropagation()}>

        <div className="donation-modal-icon">🙏</div>

        <h2 className="donation-modal-title">¿Te fue útil la app?</h2>

        <p className="donation-modal-text">
          Soy ministro y desarrollé esta herramienta para servir a otros en la obra.
          La app es gratuita y quiero que siga siéndolo. Si querés sostener ese trabajo,
          toda colaboración es bienvenida.
        </p>

        <div className="donation-modal-actions">

          {/* Ko-fi */}
          <a href={KO_FI_URL} target="_blank" rel="noopener noreferrer"
            className="donation-kofi-link" onClick={onClose}>
            <img src="/support_me_on_kofi.png" alt="Support me on Ko-fi" className="donation-kofi-img" />
          </a>

          {/* Mercado Pago */}
          <a href={MP_URL} target="_blank" rel="noopener noreferrer"
            className="donation-mp-link" onClick={onClose}>
            <img src="/logo-mercado-pago.png" alt="Mercado Pago" className="donation-mp-img" />
          </a>

          {/* Aliases */}
          <div className="donation-aliases">
            <AliasRow label="MP ARS" alias="-festerico-" />
            <AliasRow label="MP USD" alias="siete.olivo.reasume" />
          </div>

          <button className="donation-modal-btn-secondary" onClick={onDonated}>
            Ya colaboré, gracias
          </button>

        </div>

      </div>
    </div>
  )
}

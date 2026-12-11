// Aviso para instalar la app (PWA). Solo se muestra cuando el navegador confirmó que se puede instalar.
export default function InstallBanner({ onInstall, onDismiss, isMobile }) {
  return (
    <div
      className="pd-install-banner"
      role="region"
      aria-label="Instalar Púlpito Digital"
      style={{
        bottom: isMobile ? 'calc(56px + env(safe-area-inset-bottom, 0px) + 10px)' : '18px',
        left: isMobile ? 12 : 18,
        right: isMobile ? 70 : 'auto',   // en celular deja lugar al botón de ayuda
      }}
    >
      <img src="/icon-192.png" alt="" width="36" height="36" />
      <div className="pd-install-text">
        <strong>Instalá Púlpito Digital</strong>
        <span>Se abre como una app y funciona sin conexión.</span>
      </div>
      <button className="pd-install-yes" onClick={onInstall}>Instalar</button>
      <button className="pd-install-no" onClick={onDismiss} aria-label="Ahora no" title="Ahora no">✕</button>
    </div>
  )
}

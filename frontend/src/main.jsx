import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import DialogHost from './components/DialogHost'
import { AuthProvider } from './context/AuthContext'
import { notify } from './lib/dialogs'

// Si un chunk lazy ya no existe en el servidor (la app se actualizó mientras esta
// pestaña seguía abierta), se avisa en vez de recargar a ciegas y perder lo escrito.
window.addEventListener('vite:preloadError', (e) => {
  e.preventDefault()
  notify('La app se actualizó. Recargá para seguir usándola.', {
    type: 'error',
    duration: 0,
    action: { label: 'Recargar', onClick: () => window.location.reload() },
  })
})

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <AuthProvider>
      <App />
      <DialogHost />
    </AuthProvider>
  </React.StrictMode>
)

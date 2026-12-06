// Servidor de desarrollo local: reemplaza al viejo backend/server.js.
// Usa EXACTAMENTE el mismo despachador que producción.
//
//   npm run dev:api     (lee frontend/.env.local; Vite proxea /api → :3001)
import express from 'express'
import { dispatch } from './dispatch.js'

const app = express()

// CORS solo para localhost (si usás VITE_API_URL=http://localhost:3001).
app.use((req, res, next) => {
  const origin = req.headers.origin
  if (origin && /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin)
    res.setHeader('Vary', 'Origin')
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization')
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS')
  }
  if (req.method === 'OPTIONS') return res.sendStatus(204)
  next()
})

app.use(express.json({ limit: '5mb' }))
app.all('/api/*', (req, res) => dispatch(req, res))

const port = process.env.PORT || 3001
app.listen(port, () => console.log(`API local en http://localhost:${port}`))

// Punto de entrada único de la API en Vercel (ver vercel.json → rewrites).
// Toda la lógica vive en /server: routes.js (tabla de rutas), dispatch.js
// (auth + rate limit + validación) y handlers/ (un archivo por endpoint).
import { dispatch } from '../server/dispatch.js'

export default dispatch

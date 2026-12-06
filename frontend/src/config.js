// En producción (Vercel) el frontend y el backend comparten el mismo dominio,
// así que VITE_API_URL queda vacío y las llamadas van a /api/...
// En desarrollo local, crea un archivo .env.local con:
//   VITE_API_URL=http://localhost:3001
export const API_URL = import.meta.env.VITE_API_URL || '';

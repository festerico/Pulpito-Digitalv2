import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  build: {
    rollupOptions: {
      output: {
        // Vendors en chunks propios: cambian poco y se cachean entre deploys.
        manualChunks(id) {
          if (!id.includes('node_modules')) return
          if (/node_modules\/(@tiptap|prosemirror-)/.test(id)) return 'editor'
          if (/node_modules\/@supabase/.test(id)) return 'supabase'
          if (/node_modules\/(react|react-dom|scheduler)\//.test(id)) return 'react'
        },
      },
    },
  },
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: [
        'favicon.png',
        'favicon-48.png',
        'apple-touch-icon.png',
        'favicon.svg',
        'icons.svg',
        'support_me_on_kofi.png',
        'logo-mercado-pago.png',
      ],
      manifest: {
        name: 'Púlpito Digital',
        short_name: 'Púlpito',
        description: 'Herramienta para predicadores y ministros cristianos',
        id: '/',
        categories: ['education', 'productivity', 'books'],
        theme_color: '#0d1117',
        background_color: '#0d1117',
        display: 'standalone',
        orientation: 'any', // la app se usa mucho en tablet horizontal
        start_url: '/',
        scope: '/',
        lang: 'es',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: 'icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // El SW nuevo toma control apenas termina de instalarse, sin
        // esperar a que se cierren todas las pestañas/instancias abiertas.
        // Sin esto, con registerType 'autoUpdate' el SW se descarga solo
        // pero queda "esperando" — y en una PWA de tablet que casi nunca
        // se cierra del todo, eso significa quedarse días viendo un build
        // viejo que ya no existe en Vercel (de ahí los 404 en /assets/).
        skipWaiting: true,
        clientsClaim: true,

        // Aumentar límite para el bundle principal (tldraw + tiptap son grandes)
        maximumFileSizeToCacheInBytes: 4 * 1024 * 1024, // 4 MB

        // Archivos de la app que se cachean al instalar
        globPatterns: ['**/*.{js,css,html,ico,png,svg,woff,woff2}'],

        // Archivos grandes excluidos del precache (se cachean en primer uso)
        globIgnores: [
          '**/bibles/**',
          '**/strong_lexicon.json',
          '**/strong_verses.json',
          '**/confessions/**',
        ],

        // Estrategia de caché por tipo de recurso
        runtimeCaching: [

          // ── Biblias JSON: CacheFirst (se cachean al primer uso, duran 1 año) ──
          {
            urlPattern: /\/bibles\/.+\.json$/,
            handler: 'CacheFirst',
            options: {
              cacheName: 'bibles-cache',
              expiration: {
                maxEntries: 10,
                maxAgeSeconds: 365 * 24 * 60 * 60, // 1 año
              },
            },
          },

          // ── Strong lexicon: CacheFirst ──
          {
            urlPattern: /\/(strong_lexicon|strong_verses)\.json$/,
            handler: 'CacheFirst',
            options: {
              cacheName: 'strong-cache',
              expiration: {
                maxEntries: 5,
                maxAgeSeconds: 365 * 24 * 60 * 60,
              },
            },
          },

          // ── Confesiones/catecismos reformados: CacheFirst ──
          // Livianos (~75 KB en total para Heidelberg) — a diferencia de las
          // Biblias, no hace falta precache forzado al arrancar; con que se
          // abran una vez con conexión (típicamente en preparación, con
          // wifi) quedan disponibles offline para siempre.
          {
            urlPattern: /\/confessions\/.+\.json$/,
            handler: 'CacheFirst',
            options: {
              cacheName: 'confessions-cache',
              expiration: {
                maxEntries: 20,
                maxAgeSeconds: 365 * 24 * 60 * 60,
              },
            },
          },

          // ── Supabase API: NetworkFirst (intenta red, cae a caché si offline) ──
          {
            urlPattern: /supabase\.co/,
            handler: 'NetworkFirst',
            options: {
              cacheName: 'supabase-cache',
              networkTimeoutSeconds: 5,
              expiration: {
                maxEntries: 50,
                maxAgeSeconds: 24 * 60 * 60, // 24 horas
              },
            },
          },

          // ── API propia (/api/...): NetworkFirst ──
          {
            urlPattern: /\/api\//,
            handler: 'NetworkFirst',
            options: {
              cacheName: 'api-cache',
              networkTimeoutSeconds: 5,
              expiration: {
                maxEntries: 30,
                maxAgeSeconds: 60 * 60, // 1 hora
              },
            },
          },
        ],
      },
    }),
  ],
  server: {
    proxy: {
      '/api': {
        target: 'http://localhost:3001',
        changeOrigin: true,
      },
    },
  },
})

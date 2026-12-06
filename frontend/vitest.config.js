import { defineConfig } from 'vitest/config'

// Config separada de vite.config.js para no cargar el plugin PWA en los tests.
export default defineConfig({
  test: {
    environment: 'node',
    include: ['server/**/*.test.js', 'src/**/*.test.js'],
    env: {
      GROQ_API_KEY: 'test-key',
      VITE_SUPABASE_URL: 'http://supabase.test',
      VITE_SUPABASE_PUBLISHABLE_KEY: 'test-publishable-key',
    },
  },
})

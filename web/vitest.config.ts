import { defineConfig } from 'vitest/config'

export default defineConfig({
  server: {
    host: '127.0.0.1',
    // Unit tests do not need Vite's WebSocket listener.
    ws: false,
  },
  test: {
    include: ['tests/**/*.test.ts'],
  },
})

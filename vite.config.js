import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// The backend served by Laragon. The dev server proxies /api to it
// so the browser talks to the same origin (no CORS, custom `lang` header works).
const BACKEND = 'https://healthy_kitchen_backend.test'

export default defineConfig({
  plugins: [react()],
  // Inline (empty) PostCSS config so Vite does NOT walk up and load the parent
  // project's tailwind-based postcss.config.js. We use plain CSS here.
  css: { postcss: {} },
  server: {
    port: 5180,
    open: true,
    proxy: {
      '/api': {
        target: BACKEND,
        changeOrigin: true,
        secure: false, // Laragon uses a self-signed certificate
      },
    },
  },
})

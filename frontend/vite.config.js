import process from 'node:process'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    host: true,
    port: 5173,
    // 🔧 Configuration proxy pour Docker
    proxy: {
      '/api': {
        // Nom du service Docker par défaut, adresse locale avec scripts/dev-local.mjs
        target: process.env.API_PROXY_TARGET || 'http://taskflow-backend-dev:5000',
        changeOrigin: true,
        secure: false,
      },
    },
  },
})

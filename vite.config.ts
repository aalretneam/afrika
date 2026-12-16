import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

const target = 'http://127.0.0.1:' + (process.env.ARM_COUNTER_PORT || '4317')
const analyticsProxy = {
  '/api/business': {
    target,
  },
  '/api/brief-ticket': {
    target,
  },
  '/api/brief-request': {
    target,
  },
  // legacy alias (ad blockers often block URLs containing "analytics")
  '/api/analytics-request': {
    target,
  },
}

export default defineConfig({
  plugins: [react()],
  server: {
    host: '127.0.0.1',
    port: 5173,
    strictPort: true,
    proxy: analyticsProxy,
  },
  preview: {
    host: '127.0.0.1',
    port: 4173,
    proxy: analyticsProxy,
  },
})

import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

const analyticsProxy = {
  '/api/analytics-request': {
    target: 'http://127.0.0.1:4317',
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

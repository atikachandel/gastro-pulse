import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  server: {
    host: true,
    port: 5173,
    allowedHosts: ['.ngrok-free.dev', '.ngrok.io'],
    proxy: {
      '/auth': 'http://localhost:8000',
      '/analyze-gut-health': 'http://localhost:8000',
      '/schedule-appointment': 'http://localhost:8000',
      '/request-callback': 'http://localhost:8000',
      '/virtual-consult': 'http://localhost:8000',
      '/chat': 'http://localhost:8000',
      '/clinics': 'http://localhost:8000',
      '/patient-history': 'http://localhost:8000',
      '/prescriptions': 'http://localhost:8000',
      '/profile': 'http://localhost:8000',
      '/health': 'http://localhost:8000',
    },
  },
})

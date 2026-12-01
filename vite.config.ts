
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    // Local: Zitr Task FE :3000, BE :8002 (CRM stays off / uses :3003 when needed)
    port: 3000,
    strictPort: true,
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:8002',
        changeOrigin: true,
      },
      '/swagger': {
        target: 'http://127.0.0.1:8002',
        changeOrigin: true,
      },
      '/redoc': {
        target: 'http://127.0.0.1:8002',
        changeOrigin: true,
      },
      '/static': {
        target: 'http://127.0.0.1:8002',
        changeOrigin: true,
      },
      '/media': {
        target: 'http://127.0.0.1:8002',
        changeOrigin: true,
      },
    }
  }
})


import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    // Local Platform Admin / tenant portals: FE :3012, BE :8012
    host: '0.0.0.0',
    port: 3012,
    strictPort: true,
    // Allow http://{tenant}.localhost:3012 after invite create redirect
    allowedHosts: true,
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:8012',
        changeOrigin: true,
      },
      '/swagger': {
        target: 'http://127.0.0.1:8012',
        changeOrigin: true,
      },
      '/redoc': {
        target: 'http://127.0.0.1:8012',
        changeOrigin: true,
      },
      '/static': {
        target: 'http://127.0.0.1:8012',
        changeOrigin: true,
      },
      '/media': {
        target: 'http://127.0.0.1:8012',
        changeOrigin: true,
      },
    },
  },
})

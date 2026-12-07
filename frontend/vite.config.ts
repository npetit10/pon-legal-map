import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  build: {
    // The map library alone is about 1 MB before compression, and it already
    // loads in its own chunk after the sidebar. Warn only above that.
    chunkSizeWarningLimit: 1100,
  },
  server: {
    proxy: {
      // The page calls /api/counties; FastAPI only knows /counties.
      '/api': {
        target: 'http://127.0.0.1:8000',
        rewrite: (path) => path.replace(/^\/api/, ''),
      },
    },
  },
})

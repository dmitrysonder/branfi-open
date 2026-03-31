import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react()],
  publicDir: 'public',
  // Copy favicon directory to dist during build
  assetsInclude: ['favicon/**/*'],
  server: {
    proxy: {
      '/privacy': {
        target: 'http://localhost:5173',
        rewrite: () => '/',
      },
      '/disclaimer': {
        target: 'http://localhost:5173',
        rewrite: () => '/',
      },
      '/terms': {
        target: 'http://localhost:5173',
        rewrite: () => '/',
      },
    },
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks: undefined,
      },
    },
  },
})

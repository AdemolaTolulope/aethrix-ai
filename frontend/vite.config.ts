import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'node:path'

// The API target is configurable so the same build works in the sandbox,
// on Vercel (proxy to Render) and against a local FastAPI instance.
const apiTarget = process.env.VITE_API_PROXY ?? 'http://127.0.0.1:8000'

// BASE_PATH lets the same build serve from a project subpath (GitHub Pages)
// or from a domain root (Vercel / Netlify).
const basePath = process.env.VITE_BASE_PATH ?? '/'

export default defineConfig({
  base: basePath,
  plugins: [react()],
  resolve: { alias: { '@': path.resolve(__dirname, './src') } },
  server: {
    host: '0.0.0.0',
    port: 5173,
    strictPort: true,
    // Accept any preview host assigned by the sandbox / proxy.
    allowedHosts: true,
    proxy: {
      '/api': { target: apiTarget, changeOrigin: true },
    },
  },
  preview: { host: '0.0.0.0', port: 4173, allowedHosts: true },
  build: { outDir: 'dist', sourcemap: false, chunkSizeWarningLimit: 1200 },
})

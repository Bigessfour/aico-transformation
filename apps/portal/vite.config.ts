import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  // GitHub Pages project site: set VITE_BASE_PATH=/aico-transformation/ in CI
  base: process.env.VITE_BASE_PATH || '/',
  plugins: [react()],
})

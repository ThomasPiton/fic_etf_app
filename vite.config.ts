/// <reference types="vitest/config" />
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// GitHub Pages serves the site under /<repo>/
export default defineConfig({
  base: '/fic_etf_app/',
  plugins: [react()],
  test: { environment: 'node' },
})

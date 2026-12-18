import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// Base path:
//  - default './'  -> relative asset URLs; works for local dev/preview, root hosts, and any
//    GitHub Pages project subpath (e.g. /basisping/).
//  - VITE_BASE=/basisping/ -> absolute subpath (used by the GitHub Actions Pages workflow).
export default defineConfig({
  base: process.env.VITE_BASE ?? './',
  plugins: [react(), tailwindcss()],
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
})

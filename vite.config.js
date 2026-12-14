import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// base: served from https://<user>.github.io/task-inventory/ on GitHub Pages,
// so asset URLs need that prefix. Overridable for other hosts:
//   BASE_PATH=/ npm run build
export default defineConfig({
  plugins: [react()],
  base: process.env.BASE_PATH ?? '/task-inventory/',
  build: { outDir: 'dist' }
})

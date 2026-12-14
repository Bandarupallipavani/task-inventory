import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Served from the root of https://survey.vjstartup.com/, so base is '/'.
// public/CNAME is copied into dist/ on every build, which keeps the custom
// domain pinned to the site. Override for a subpath host:
//   BASE_PATH=/task-inventory/ npm run build
export default defineConfig({
  plugins: [react()],
  base: process.env.BASE_PATH ?? '/',
  build: { outDir: 'dist' }
})

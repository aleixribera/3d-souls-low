import { defineConfig } from 'vite'
// Relative base: the page is served under /souls/ on the home server and at / in development.
export default defineConfig({ base: './', build: { target: 'es2023', chunkSizeWarningLimit: 900 } })

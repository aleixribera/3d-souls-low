import { defineConfig } from 'vite';
import legacy from './tools/vite/legacy.mts';
import assets from './tools/vite/assets.mts';

export default defineConfig({
  root: '.',
  publicDir: false,
  base: './',
  plugins: [legacy(), assets()],
  // The repo holds ~500 MB of docs, renders and tools: scan only the page, watch only what the page is built from.
  optimizeDeps: { entries: ['combat-arena-3d.html'], include: ['three'] },
  server: {
    port: 5173, strictPort: false,
    forwardConsole: false,   // the page's console stays in the page (tests read it there)
    watch: { ignored: ['**/docs/**', '**/design/**', '**/reports/**', '**/replays/**', '**/tools/**', '**/.scratch/**', '**/assets/**', '**/server/**', '**/.claude/**', '**/dist/**', '**/js/baked/**'] },
  },
  build: {
    outDir: 'dist',
    target: 'es2022',
    emptyOutDir: true,
    sourcemap: true,
    assetsInlineLimit: 0,
    rolldownOptions: { input: { main: 'combat-arena-3d.html' } },
  },
});

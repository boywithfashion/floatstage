import { defineConfig } from 'vite';
import { fileURLToPath } from 'node:url';

export default defineConfig({
  base: './', // the built demo works from any folder, GitHub Pages included
  resolve: { alias: [
    { find: 'floatstage/style.css', replacement: fileURLToPath(new URL('../src/style.css', import.meta.url)) },
    { find: 'floatstage', replacement: fileURLToPath(new URL('../src/index.js', import.meta.url)) },
  ] },
  build: { outDir: '../dist-demo', emptyOutDir: true, chunkSizeWarningLimit: 900 },
});

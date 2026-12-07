import { resolve } from 'node:path';
import { defineConfig } from 'vite';

export default defineConfig({
  build: {
    chunkSizeWarningLimit: 1500,
    rollupOptions: {
      input: { game: resolve(import.meta.dirname, 'index.html'), sfx: resolve(import.meta.dirname, 'sfx.html') },
    },
  },
});

import { defineConfig } from 'vite';

export default defineConfig({
  // Relative base so the build works on GitHub Pages / itch.io subpaths.
  base: './',
  server: {
    port: 5175,
    host: true
  },
  build: {
    chunkSizeWarningLimit: 2000
  }
});

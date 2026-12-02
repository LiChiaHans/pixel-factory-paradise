import { defineConfig } from 'vite';

export default defineConfig({
  base: '/pixel-factory-paradise/',
  build: {
    outDir: 'dist',
    assetsDir: 'assets',
    sourcemap: false,
  },
  server: {
    port: 5173,
    host: true,
  },
});

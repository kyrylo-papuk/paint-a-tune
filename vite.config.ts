import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

// base './' — сайт живёт в подпапке GitHub Pages, пути должны быть относительными
export default defineConfig({
  base: './',
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  server: { host: '127.0.0.1', port: 5173 },
  build: { target: 'es2022', chunkSizeWarningLimit: 1600 },
});

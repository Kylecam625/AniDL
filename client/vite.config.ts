import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const directory = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  root: directory,
  plugins: [react()],
  server: {
    host: '127.0.0.1',
    port: 4317,
    open: true,
    strictPort: true,
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:4318',
        changeOrigin: false
      },
      '/ws': {
        target: 'ws://127.0.0.1:4318',
        ws: true
      }
    }
  },
  preview: {
    host: '127.0.0.1',
    port: 4317
  },
  build: {
    outDir: path.resolve(directory, '../dist/client'),
    emptyOutDir: true,
    sourcemap: true,
    target: 'es2022'
  }
});

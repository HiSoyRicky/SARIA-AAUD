// vite.config.js

import react from '@vitejs/plugin-react';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const API_URL = process.env.VITE_API_URL || 'http://localhost:3000';
const FILES_URL = process.env.VITE_FILES_URL || API_URL;
const { version: appVersion } = JSON.parse(
  readFileSync(path.resolve(__dirname, '../../package.json'), 'utf8')
);

export default defineConfig({
  plugins: [react()],
  base: '/',
  define: {
    __APP_VERSION__: JSON.stringify(appVersion),
  },
  resolve: {
    alias: {
      '@': path.resolve(__dirname, 'src'),
    },
  },
  server: {
    host: true,
    port: 5173,
    proxy: {
      '/api': {
        target: API_URL,
        changeOrigin: true,
        secure: false,
        ws: true,
      },
      '/socket.io': {
        target: API_URL,
        changeOrigin: true,
        ws: true,
      },
      '/uploads': {
        target: FILES_URL,
        changeOrigin: true,
      },
      '/fotos_personal': {
        target: FILES_URL,
        changeOrigin: true,
        secure: false,
      },
    },
  },
  build: {
    chunkSizeWarningLimit: 2000,
  },
});

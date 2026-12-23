import { readFileSync } from 'node:fs';
import { svelte } from '@sveltejs/vite-plugin-svelte';
import { defineConfig } from 'vitest/config';
import { pdfjsAssets } from './build/pdfjs-assets.js';
import { serviceWorker } from './build/service-worker.js';

const readJson = (path) => JSON.parse(readFileSync(path, 'utf8'));
const { version } = readJson('package.json');

// `vite preview` sends the production headers, so the end-to-end tests run under the real CSP.
const productionHeaders = Object.fromEntries(
  readJson('vercel.json').headers[0].headers.map(({ key, value }) => [key, value]),
);

export default defineConfig({
  plugins: [svelte(), pdfjsAssets(), serviceWorker()],
  define: { __APP_VERSION__: JSON.stringify(version) },
  build: { target: 'es2022' },
  worker: { format: 'es' },
  optimizeDeps: {
    // Lazy imports are listed here, or Vite finds them late and reloads the page mid-conversion.
    include: [
      '@cantoo/pdf-lib',
      '@jsquash/webp > wasm-feature-detect',
      'fflate',
      'libheif-js/libheif-wasm/libheif-bundle.mjs',
      'pdfjs-dist',
    ],
    exclude: ['@jsquash/avif', '@jsquash/jpeg', '@jsquash/oxipng', '@jsquash/webp'],
  },
  preview: { headers: productionHeaders },
  test: { include: ['tests/**/*.test.ts'] },
});

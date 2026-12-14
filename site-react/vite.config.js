import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { resolve } from 'node:path';
import { readFileSync } from 'node:fs';
import { CONTACTS, CONTENT } from './src/data/content.js';
import { withAnalytics } from './scripts/analytics.mjs';

export default defineConfig(({ mode }) => {
  const standaloneEn = mode === 'standalone-en';
  const en = resolve(__dirname, 'en/index.html');
  return {
    base: './',
    publicDir: standaloneEn ? false : 'public',
    define: { __EN_ONLY__: JSON.stringify(standaloneEn) },
    plugins: [
      react(), tailwindcss(),
      {
        name: 'site-bundle',
        apply: 'build',
        transformIndexHtml: html => withAnalytics(html, standaloneEn),
        load(id) {
          if (!standaloneEn) return;
          // EN cases and bots are derived from shared data. Export only the final values.
          if (id === resolve(__dirname, 'src/data/content.js')) {
            return `export const CONTACTS = ${JSON.stringify(CONTACTS)};
                    export const CONTENT = ${JSON.stringify({ en: CONTENT.en })};`;
          }
          if (id === resolve(__dirname, 'src/data/blogIndex.json')) {
            return JSON.stringify({ en: JSON.parse(readFileSync(id, 'utf8')).en });
          }
        },
      },
    ],
    build: {
      outDir: standaloneEn ? 'dist-en' : 'dist',
      emptyOutDir: true,
      rollupOptions: { input: standaloneEn ? { en } : { main: resolve(__dirname, 'index.html'), en } },
    },
  };
});

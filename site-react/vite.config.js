import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { resolve } from 'node:path';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { CONTACTS, CONTENT } from './src/data/content.js';
import { withAnalytics } from './scripts/analytics.mjs';

const lenisEntry = createRequire(import.meta.url).resolve('lenis');

export default defineConfig(({ mode }) => {
  const standaloneEn = mode === 'standalone-en';
  const en = resolve(__dirname, 'en/index.html');
  return {
    base: './',
    publicDir: standaloneEn ? false : 'public',
    optimizeDeps: { exclude: ['lenis'] },
    define: { __EN_ONLY__: JSON.stringify(standaloneEn) },
    plugins: [
      react(), tailwindcss(),
      {
        name: 'cancellable-lenis-frames',
        transform(code, id) {
          if (id !== lenisEntry) return;
          // Scope the scheduler to Lenis only, leaving window and other modules untouched.
          return `import { requestLenisFrame as requestAnimationFrame } from '/src/motion.js';\n${code}`;
        },
      },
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

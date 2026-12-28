import { readFileSync } from 'node:fs';
import type { Plugin } from 'vite';
import { defineConfig } from 'vitest/config';
import { NAME } from './src/data/name';
import { licenses } from './tools/licenses';

/** Setzt den Namen des Spiels in index.html ein. */
const name: Plugin = { name: 'name', transformIndexHtml: { order: 'pre', handler: (html) => html.replaceAll('%NAME%', NAME) } };

export default defineConfig(async ({ mode }) => ({
  // Relativ, damit die Seite unter GitHub Pages und in der Desktop-Hülle läuft.
  base: './',
  define: { __VERSION__: JSON.stringify((JSON.parse(readFileSync('package.json', 'utf8')) as { version: string }).version) },
  plugins: [name, licenses(), ...(mode === 'demo' ? [(await import('./tools/demo')).demo()] : [])],
  build: mode === 'single'
    ? { outDir: 'dist-single', assetsInlineLimit: 1e8, cssCodeSplit: false, chunkSizeWarningLimit: 2000, rolldownOptions: { output: { codeSplitting: false } } }
    : { outDir: mode === 'demo' ? 'dist-demo' : 'dist', chunkSizeWarningLimit: 900 },
  test: { include: ['tests/**/*.test.ts'] },
}));

import { defineConfig } from 'vitest/config';

export default defineConfig(({ mode }) => ({
  // Relativ, damit die Seite unter GitHub Pages und später in einer Desktop-Hülle läuft.
  base: './',
  build: mode === 'single'
    ? { outDir: 'dist-single', assetsInlineLimit: 1e8, cssCodeSplit: false, chunkSizeWarningLimit: 2000, rolldownOptions: { output: { codeSplitting: false } } }
    : { chunkSizeWarningLimit: 900 },
  test: { include: ['tests/**/*.test.ts'] },
}));

import { defineConfig } from 'vite';

export default defineConfig({
  root: import.meta.dirname,
  base: './',
  build: { outDir: '../../dist-klangprobe', emptyOutDir: true, rolldownOptions: { input: import.meta.dirname + '/klangprobe.html', output: { codeSplitting: false } } },
});

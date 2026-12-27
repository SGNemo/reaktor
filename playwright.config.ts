import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: 'e2e',
  timeout: 60_000,
  // Auf GitHub ist Chrome schon da, darum lädt dort niemand einen Browser nach.
  use: { locale: 'de-DE', ...(process.env.CI ? { channel: 'chrome' } : {}), baseURL: 'http://localhost:4174', viewport: { width: 1280, height: 720 }, launchOptions: { args: ['--enable-unsafe-swiftshader'] } },
  webServer: { command: 'npm run build && npx vite preview --port 4174 --strictPort', url: 'http://localhost:4174', timeout: 90_000 },
});

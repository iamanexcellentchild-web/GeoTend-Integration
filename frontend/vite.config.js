import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

// Same origin as the real site: the browser only ever talks to this server,
// which passes API calls on to Django. That keeps the login cookie first-party.
const toDjango = { target: 'http://127.0.0.1:8000', changeOrigin: false };

export default defineConfig({
  plugins: [react()],
  server: {
    port: 3000,
    proxy: { '/api': toDjango, '/admin': toDjango, '/static': toDjango },
  },
  test: { environment: 'jsdom', restoreMocks: true, unstubGlobals: true },
});

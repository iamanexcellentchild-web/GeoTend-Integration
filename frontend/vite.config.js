import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import { defineConfig } from 'vitest/config';

// Same origin as the real site: the browser only ever talks to this server,
// which passes API calls on to Django. That keeps the login cookie first-party.
const toDjango = { target: 'http://127.0.0.1:8000', changeOrigin: false };

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      // Same file name as before, so installed copies update themselves.
      filename: 'service-worker.js',
      manifestFilename: 'manifest.json',
      registerType: 'autoUpdate',
      injectRegister: false,
      workbox: {
        // Only the app's own files. API responses must never be added here:
        // they are private and phones get shared.
        globPatterns: ['**/*.{js,css,html,svg}', '**/*-latin-wght-*.woff2'],
        navigateFallbackDenylist: [/^\/(api|admin|static)\//],
        // Scanning and the map need a connection, so they download only when opened.
        globIgnores: ['**/QrScanner*', '**/qr-scanner*', '**/ClassMap*'],
        cleanupOutdatedCaches: true,
      },
      includeManifestIcons: false,
      manifest: {
        name: 'GeoTend',
        short_name: 'GeoTend',
        description: 'University attendance checked by location and a changing QR code',
        start_url: '/',
        display: 'standalone',
        background_color: '#f6f8fb',
        theme_color: '#ffffff',
        categories: ['education', 'productivity'],
        icons: [
          { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: '/logo.svg', sizes: 'any', type: 'image/svg+xml' },
        ],
        shortcuts: [{ name: 'Join session', url: '/student/join' }],
      },
    }),
  ],
  // The site's security policy does not allow files embedded in the CSS.
  build: { assetsInlineLimit: 0 },
  server: {
    port: 3000,
    proxy: { '/api': toDjango, '/admin': toDjango, '/static': toDjango },
  },
  test: { environment: 'jsdom', restoreMocks: true, unstubGlobals: true },
});

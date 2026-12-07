import { preact } from '@preact/preset-vite';
import { VitePWA } from 'vite-plugin-pwa';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  base: '/trainle/',
  plugins: [
    preact(),
    VitePWA({
      registerType: 'autoUpdate',
      manifest: {
        name: 'Trainle',
        short_name: 'Trainle',
        description: 'A daily game: guess the country from its railways.',
        start_url: '/trainle/',
        scope: '/trainle/',
        display: 'standalone',
        orientation: 'portrait',
        background_color: '#141517',
        theme_color: '#141517',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          {
            src: 'icon-maskable.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      workbox: {
        // The shell and country lists are precached; each country's map is
        // cached when first used (its URL carries a content hash).
        globPatterns: [
          '**/*.{js,css,html,svg}',
          'icon-192.png',
          'data/index.json',
          'data/all-countries.json',
        ],
        runtimeCaching: [
          {
            urlPattern: ({ url }) => url.pathname.includes('/data/countries/'),
            handler: 'CacheFirst',
            options: {
              cacheName: 'trainle-countries',
              expiration: { maxEntries: 150 },
            },
          },
        ],
      },
    }),
  ],
  test: { include: ['src/**/*.test.ts'] },
});

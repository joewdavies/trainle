import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  base: '/trainle/',
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      // The page links public/site.webmanifest, as every game does.
      manifest: false,
      workbox: {
        // The shell and country lists are precached; each country's map is
        // cached when first used (its URL carries a content hash).
        globPatterns: [
          '**/*.{js,css,html,svg}',
          'android-chrome-192x192.png',
          'img/trainle-icon*.png',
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
  // The kit ships source, so its peers must resolve to one copy.
  resolve: { dedupe: ['react', 'react-dom', '@mantine/core'] },
  test: {
    include: ['src/**/*.test.ts'],
    server: {
      deps: {
        inline: [/minigame-kit/, /react-confetti-explosion/, /react-snowfall/],
      },
    },
  },
});

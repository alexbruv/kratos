import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  server: {
    // Lets `npm run dev` talk to the sync API when it's served separately via
    // `netlify functions:serve` (useful when `netlify dev`'s Edge Functions bootstrap
    // isn't available, e.g. offline/sandboxed). Not needed when running under `netlify dev`.
    proxy: {
      '/api': 'http://localhost:9999',
    },
  },
  preview: {
    // Same as `server.proxy` above, but for `vite preview` — needed to exercise push
    // notifications locally, since the real service worker (and therefore a real push
    // subscription) only registers against a production build, not `vite dev`.
    proxy: {
      '/api': 'http://localhost:9999',
    },
  },
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg'],
      // Custom service worker (src/sw.ts) instead of a generated one — push notifications need a
      // `push` event listener, which the generateSW strategy has no hook for.
      strategies: 'injectManifest',
      srcDir: 'src',
      filename: 'sw.ts',
      injectManifest: {
        globPatterns: ['**/*.{js,css,html,svg,png,ico,woff,woff2}'],
      },
      manifest: {
        id: '/',
        name: 'Kratos',
        short_name: 'Kratos',
        description: 'A dead-simple gym habit tracker. One tap a day.',
        theme_color: '#D1352E',
        background_color: '#FAF6EE',
        display: 'standalone',
        orientation: 'portrait',
        start_url: '/',
        icons: [
          {
            src: 'icons/icon-192.png',
            sizes: '192x192',
            type: 'image/png',
          },
          {
            src: 'icons/icon-512.png',
            sizes: '512x512',
            type: 'image/png',
          },
          {
            src: 'icons/icon-512-maskable.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
    }),
  ],
})

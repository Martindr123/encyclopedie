import { svelte } from '@sveltejs/vite-plugin-svelte'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

// The site is published at https://<user>.github.io/encyclopedie/,
// so the built app (and `npm run preview`) lives under /encyclopedie/. Local dev stays at /.
export default defineConfig(({ command, isPreview }) => ({
  base: command === 'build' || isPreview ? '/encyclopedie/' : '/',
  plugins: [
    svelte(),
    VitePWA({
      // A new version is downloaded in the background and used on next load.
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg', 'apple-touch-icon.png'],
      manifest: {
        name: 'Encyclopédie',
        short_name: 'Encyclopédie',
        description: "Mon espace de connaissances, dans le temps et l'espace.",
        lang: 'fr',
        display: 'standalone',
        theme_color: '#2f4a5e',
        background_color: '#f6f4ef',
        icons: [
          { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png' },
          {
            src: 'maskable-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      workbox: {
        // Everything the app needs is cached at install time, so it works offline.
        globPatterns: ['**/*.{js,css,html,svg,png,ico,webmanifest}'],
      },
    }),
  ],
}))

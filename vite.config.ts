import { svelte } from '@sveltejs/vite-plugin-svelte'
import { createHash } from 'node:crypto'
import { readFileSync, readdirSync } from 'node:fs'
import { join, relative } from 'node:path'
import { defineConfig, type Plugin } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

// Map data lives in donnees/ and fiche images in contenu/medias/ (outside src/ and
// public/, as the project brief asks). This small plugin serves them in dev and
// copies them into the build.
const DOSSIERS_DE_DONNEES = [
  'donnees/frontieres',
  'donnees/fond',
  'donnees/territoires',
  'donnees/monde',
  'contenu/medias',
]
// Notes for me (corrections, reports) stay in the repository, not in the app.
const NON_PUBLIES = /\.(md|yaml)$/

function fichiersDeDonnees(): string[] {
  return DOSSIERS_DE_DONNEES.flatMap((dossier) =>
    readdirSync(dossier, { recursive: true, withFileTypes: true })
      .filter((f) => f.isFile() && !f.name.startsWith('.') && !NON_PUBLIES.test(f.name))
      .map((f) => relative('.', join(f.parentPath, f.name))),
  )
}

function servirDonnees(): Plugin {
  return {
    name: 'servir-donnees',
    configureServer(serveur) {
      serveur.middlewares.use((requete, reponse, suite) => {
        const chemin = decodeURIComponent((requete.url ?? '').split('?')[0]).replace(/^\//, '')
        if (!fichiersDeDonnees().includes(chemin)) return suite()
        reponse.setHeader(
          'Content-Type',
          chemin.endsWith('.json') || chemin.endsWith('.geojson')
            ? 'application/json'
            : 'text/plain',
        )
        reponse.end(readFileSync(chemin))
      })
    },
    generateBundle() {
      for (const fichier of fichiersDeDonnees()) {
        this.emitFile({ type: 'asset', fileName: fichier, source: readFileSync(fichier) })
      }
    },
  }
}

// Borders of history (about 6 MB) are not part of the first download: the app
// starts offline with its light shell, then stores the borders one file at a
// time in the background (src/lib/horsLigne.svelte.ts). Their cache is named
// after their content, so new borders replace the old ones automatically.
const CACHE_FRONTIERES = (() => {
  const empreinte = createHash('sha256')
  for (const f of fichiersDeDonnees()
    .filter((f) => f.startsWith('donnees/frontieres/'))
    .sort()) {
    empreinte.update(f).update(readFileSync(f))
  }
  return `frontieres-${empreinte.digest('hex').slice(0, 10)}`
})()

// The site is published at https://<user>.github.io/encyclopedie/,
// so the built app (and `npm run preview`) lives under /encyclopedie/. Local dev stays at /.
export default defineConfig(({ command, isPreview }) => ({
  base: command === 'build' || isPreview ? '/encyclopedie/' : '/',
  define: { __CACHE_FRONTIERES__: JSON.stringify(CACHE_FRONTIERES) },
  plugins: [
    svelte(),
    servirDonnees(),
    VitePWA({
      // A new version is downloaded in the background and used the next time the
      // app is opened: no reload while it is in use (that felt like lag on iPhone).
      registerType: 'prompt',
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
        // The app's shell is cached at install time (about 4 MB), so it starts
        // offline. A small first download finishes before iOS pauses the app.
        globPatterns: ['**/*.{js,mjs,css,html,svg,png,jpg,jpeg,webp,ico,webmanifest,json,geojson}'],
        globIgnores: ['donnees/frontieres/*.geojson'],
        maximumFileSizeToCacheInBytes: 2 * 1024 * 1024,
        // The first install takes control of the open page at once, so the
        // background download of the borders goes through the cache.
        clientsClaim: true,
        runtimeCaching: [
          {
            // Written inline: this function is copied as is into the service worker.
            urlPattern: ({ url }) => /\/donnees\/frontieres\/[^/]+\.geojson$/.test(url.pathname),
            handler: 'CacheFirst',
            options: { cacheName: CACHE_FRONTIERES },
          },
        ],
      },
    }),
  ],
}))

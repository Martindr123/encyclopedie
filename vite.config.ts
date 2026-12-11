import { svelte } from '@sveltejs/vite-plugin-svelte'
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

// The site is published at https://<user>.github.io/encyclopedie/,
// so the built app (and `npm run preview`) lives under /encyclopedie/. Local dev stays at /.
export default defineConfig(({ command, isPreview }) => ({
  base: command === 'build' || isPreview ? '/encyclopedie/' : '/',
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
        // Everything the app needs is cached at install time, so it works offline.
        globPatterns: ['**/*.{js,mjs,css,html,svg,png,jpg,jpeg,webp,ico,webmanifest,json,geojson}'],
        // All borders of history are stored offline (about 7 MB).
        maximumFileSizeToCacheInBytes: 2 * 1024 * 1024,
      },
    }),
  ],
}))

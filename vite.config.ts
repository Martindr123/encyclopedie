import { svelte } from '@sveltejs/vite-plugin-svelte'
import { createHash } from 'node:crypto'
import { readFileSync, readdirSync } from 'node:fs'
import { join, relative } from 'node:path'
import { defineConfig, type Plugin } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'
import { indexer, lireDossier } from './src/fiches/dossier'
import { construireCatalogue } from './src/notions/catalogue'
import { cheminDetail, construireDetails } from './src/notions/details'
import { lireDonneesReference } from './src/notions/donneesReference'
import { notionsDeReference } from './src/notions/notions'
import { ONGLETS_THEMES } from './src/onglets/onglets'

// Map data lives in donnees/ and fiche images in contenu/medias/ (outside src/ and
// public/, as the project brief asks). This small plugin serves them in dev and
// copies them into the build.
const DOSSIERS_DE_DONNEES = [
  'donnees/frontieres',
  'donnees/fond',
  'donnees/territoires',
  'donnees/monde',
  'donnees/frise',
  'donnees/themes',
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

const lireJson = (chemin: string): unknown => JSON.parse(readFileSync(chemin, 'utf8'))
const reference = () => lireDonneesReference(lireJson)
// Fiches may link to the app's own notions (Cicéron, the Vandals…), not only to fiches.
const idsDeReference = () => {
  const r = reference()
  return new Set(notionsDeReference(r.territoires, r.monde, r.frise, r.themes).map((n) => n.id))
}

// The fiches of contenu/: their light index (everything but the text) becomes
// the module 'virtual:fiches', read at startup. Texts are loaded when a fiche
// is opened (src/fiches/depot.ts).
function indexFiches(): Plugin {
  const ID = 'virtual:fiches'
  const RESOLU = '\0virtual:fiches'
  return {
    name: 'index-fiches',
    resolveId: (id) => (id === ID ? RESOLU : undefined),
    load(id) {
      if (id !== RESOLU) return
      const fichiers = Object.fromEntries(
        readdirSync('contenu')
          .filter((nom) => nom.endsWith('.md'))
          .map((nom) => [`/contenu/${nom}`, readFileSync(join('contenu', nom), 'utf8')]),
      )
      const { fiches, erreurs } = lireDossier(fichiers, idsDeReference())
      return `export const index = ${JSON.stringify(fiches.map(indexer))}\nexport const erreurs = ${JSON.stringify(erreurs)}\n`
    },
    // In development, an edited, added or removed fiche reloads the page.
    configureServer(serveur) {
      serveur.watcher.add('contenu')
      serveur.watcher.on('all', (_, chemin) => {
        if (!/[\\/]contenu[\\/][^\\/]+\.md$/.test(chemin)) return
        const module = serveur.moduleGraph.getModuleById(RESOLU)
        if (module) serveur.moduleGraph.invalidateModule(module)
        serveur.ws.send({ type: 'full-reload' })
      })
    },
  }
}

// catalogue.json: every notion of the app, and notions/<id>.json: what the app
// shows of each of its own notions. For other tools (the encyclopedie-mcp
// server finds ids in the catalogue, and reads a notion's details when Claude
// opens it). See src/notions/catalogue.ts and src/notions/details.ts.
function catalogue(): Plugin {
  const construire = () => {
    const fichiers = Object.fromEntries(
      readdirSync('contenu')
        .filter((nom) => nom.endsWith('.md'))
        .map((nom) => [`/contenu/${nom}`, readFileSync(join('contenu', nom), 'utf8')]),
    )
    return JSON.stringify(
      construireCatalogue({
        ...reference(),
        fiches: lireDossier(fichiers).fiches.map(indexer),
      }),
    )
  }
  const details = () =>
    construireDetails(
      reference(),
      Object.fromEntries(
        ONGLETS_THEMES.map((id) => [id, lireJson(`donnees/themes/${id}/resumes.json`)]),
      ) as Record<string, Record<string, string>>,
    )
  return {
    name: 'catalogue',
    configureServer(serveur) {
      serveur.middlewares.use('/catalogue.json', (_, reponse) => {
        reponse.setHeader('Content-Type', 'application/json')
        reponse.end(construire())
      })
      serveur.middlewares.use('/notions/', (requete, reponse, suite) => {
        const chemin = `notions${(requete.url ?? '').split('?')[0]}`
        const detail = details().find((d) => cheminDetail(d.id) === chemin)
        if (!detail) return suite()
        reponse.setHeader('Content-Type', 'application/json')
        reponse.end(JSON.stringify(detail))
      })
    },
    generateBundle() {
      this.emitFile({ type: 'asset', fileName: 'catalogue.json', source: construire() })
      for (const d of details()) {
        this.emitFile({ type: 'asset', fileName: cheminDetail(d.id), source: JSON.stringify(d) })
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
  define: {
    __CACHE_FRONTIERES__: JSON.stringify(CACHE_FRONTIERES),
    // When this version was built, shown in the ☰ menu.
    __VERSION__: JSON.stringify(new Date().toISOString()),
  },
  plugins: [
    svelte(),
    servirDonnees(),
    indexFiches(),
    catalogue(),
    VitePWA({
      // A new version is downloaded in the background, then applied by
      // src/lib/miseAJour.svelte.ts: at launch, or from the ☰ menu. Never a
      // reload by surprise while the app is in use (that felt like lag on iPhone).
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
        // catalogue.json and notions/ are for other tools, not the app.
        globIgnores: ['donnees/frontieres/*.geojson', 'catalogue.json', 'notions/**'],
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

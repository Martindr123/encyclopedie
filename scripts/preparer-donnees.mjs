// Prepares the map data used by the app, from pinned upstream versions.
//
//   npm run donnees
//
// 1. Downloads the raw files into scripts/.cache/ (ignored by git).
// 2. Simplifies them with mapshaper so the whole history stays light enough
//    to be stored offline on a phone.
// 3. Writes the result into donnees/ (versioned, served by the app).
//
// Simplification settings are explained in scripts/README.md.

import { createHash } from 'node:crypto'
import { existsSync } from 'node:fs'
import { mkdir, readFile, rm, stat, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import mapshaper from 'mapshaper'

const RACINE = join(dirname(fileURLToPath(import.meta.url)), '..')
const CACHE = join(RACINE, 'scripts', '.cache')
const SORTIE = join(RACINE, 'donnees')

// Upstream versions: change these to update the data, then run the script again.
const HISTORICAL_BASEMAPS = {
  commit: '2bc211e',
  base: 'https://raw.githubusercontent.com/aourednik/historical-basemaps',
}
const NATURAL_EARTH = {
  commit: 'master',
  base: 'https://raw.githubusercontent.com/nvkelso/natural-earth-vector',
}

// Earliest year shown by the app. The snapshot at (or just before) this year is kept.
const PREMIERE_ANNEE = -2000

// Number of hues in the map palette (see src/carte/style.ts).
const NOMBRE_DE_TEINTES = 12

async function telecharger(url, fichier) {
  const chemin = join(CACHE, fichier)
  if (existsSync(chemin)) return chemin
  process.stdout.write(`  téléchargement ${fichier}… `)
  const reponse = await fetch(url)
  if (!reponse.ok) throw new Error(`${url} : ${reponse.status}`)
  await mkdir(dirname(chemin), { recursive: true })
  await writeFile(chemin, Buffer.from(await reponse.arrayBuffer()))
  console.log('ok')
  return chemin
}

// "world_bc500.geojson" -> -500 ; "world_1492.geojson" -> 1492
function anneeDuFichier(nom) {
  const m = nom.match(/^world_(bc)?(\d+)\.geojson$/)
  if (!m) return null
  return m[1] ? -Number(m[2]) : Number(m[2])
}

// Same entity -> same hue at every date, so a state keeps its colour through time.
function teinte(nom) {
  const empreinte = createHash('md5').update(nom).digest()
  return empreinte.readUInt32BE(0) % NOMBRE_DE_TEINTES
}

async function simplifier(entree, commandes) {
  const sortie = await mapshaper.applyCommands(`-i entree.json ${commandes} -o sortie.json`, {
    'entree.json': await readFile(entree, 'utf8'),
  })
  return JSON.parse(sortie['sortie.json'])
}

function taille(octets) {
  return `${(octets / 1024).toFixed(0)} Ko`
}

async function preparerFrontieres() {
  console.log('Frontières historiques (historical-basemaps)')
  const { commit, base } = HISTORICAL_BASEMAPS
  // The upstream index.json misses some files, so list the folder itself.
  const liste = JSON.parse(
    await readFile(
      await telecharger(
        `https://api.github.com/repos/aourednik/historical-basemaps/contents/geojson?ref=${commit}`,
        `hb-${commit}/liste.json`,
      ),
    ),
  )

  const annees = liste
    .map((e) => ({ annee: anneeDuFichier(e.name), fichier: e.name }))
    .filter((e) => e.annee !== null)
    .sort((a, b) => a.annee - b.annee)
  // Keep the snapshot in force at PREMIERE_ANNEE, and every later one.
  const premier = annees.findLastIndex((e) => e.annee <= PREMIERE_ANNEE)
  const retenues = annees.slice(Math.max(premier, 0))

  const dossier = join(SORTIE, 'frontieres')
  await rm(dossier, { recursive: true, force: true })
  await mkdir(dossier, { recursive: true })

  let total = 0
  const instantanes = []
  for (const { annee, fichier } of retenues) {
    const brut = await telecharger(
      `${base}/${commit}/geojson/${fichier}`,
      `hb-${commit}/${fichier}`,
    )
    // -simplify: topology-aware, so neighbours keep a shared border (no gaps or overlaps).
    // keep-shapes: small islands are never erased. -filter-slivers removes leftover crumbs.
    const geo = await simplifier(
      brut,
      '-simplify 6% weighted keep-shapes -filter-slivers -filter-fields NAME,SUBJECTO,PARTOF,BORDERPRECISION',
    )
    geo.features = geo.features.filter((f) => f.geometry)
    for (const f of geo.features) {
      const p = f.properties ?? {}
      const nom = p.NAME ?? null
      const souverain = p.SUBJECTO && p.SUBJECTO !== nom ? p.SUBJECTO : null
      f.properties = {
        nom,
        souverain,
        ensemble: p.PARTOF && p.PARTOF !== nom ? p.PARTOF : null,
        precision: Number(p.BORDERPRECISION) || 1,
        teinte: teinte(souverain ?? nom ?? ''),
      }
    }
    const nomSortie = `${annee}.geojson`
    const contenu = JSON.stringify(arrondir(geo))
    await writeFile(join(dossier, nomSortie), contenu)
    total += contenu.length
    instantanes.push({ annee, fichier: `frontieres/${nomSortie}` })
    const avant = (await stat(brut)).size
    console.log(`  ${String(annee).padStart(6)} : ${taille(avant)} -> ${taille(contenu.length)}`)
  }

  await writeFile(join(dossier, 'index.json'), JSON.stringify({ instantanes }, null, 2) + '\n')
  console.log(
    `  ${instantanes.length} instantanés, ${(total / 1024 / 1024).toFixed(1)} Mo au total`,
  )
}

async function preparerFond() {
  console.log('Fond de carte (Natural Earth)')
  const { commit, base } = NATURAL_EARTH
  const dossier = join(SORTIE, 'fond')
  await mkdir(dossier, { recursive: true })
  for (const [source, cible, commandes] of [
    ['ne_50m_land', 'terres', '-simplify 40% weighted keep-shapes -filter-fields featurecla'],
    ['ne_50m_lakes', 'lacs', '-filter "scalerank <= 2" -simplify 40% weighted -filter-fields name'],
  ]) {
    const brut = await telecharger(
      `${base}/${commit}/geojson/${source}.geojson`,
      `ne-${commit}/${source}.geojson`,
    )
    const geo = await simplifier(brut, commandes)
    const contenu = JSON.stringify(arrondir(geo))
    await writeFile(join(dossier, `${cible}.geojson`), contenu)
    console.log(`  ${cible} : ${taille((await stat(brut)).size)} -> ${taille(contenu.length)}`)
  }
}

// 3 decimals ≈ 100 m: far finer than anything visible at world or continent scale.
function arrondir(geo) {
  const r = (n) => Math.round(n * 1000) / 1000
  const parcourir = (c) => (typeof c[0] === 'number' ? c.map(r) : c.map(parcourir))
  for (const f of geo.features) {
    if (f.geometry?.coordinates) f.geometry.coordinates = parcourir(f.geometry.coordinates)
  }
  return geo
}

await preparerFrontieres()
await preparerFond()
console.log('Terminé. Pense à mettre à jour donnees/SOURCES.md si une version a changé.')

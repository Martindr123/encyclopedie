// Prepares the main cities of today's countries, shown on the map when a
// country is open (Geography tab, or the world of today).
//
//   npm run villes
//
// Source: Natural Earth's populated places (public domain), the same file that
// gives the capitals in preparer-monde.mjs. Run `npm run monde` first: the
// countries and their capitals come from donnees/monde/pays.json.
//
// Writes donnees/monde/villes.json: for each country (by its code), its largest
// cities other than the capital, the largest first, with their French name,
// position and population (the urban area, Natural Earth's POP_MAX).
//
// Which cities? Those of at least MINIMUM inhabitants, MAXIMUM per country at
// most. A country with no such city still gets its PLANCHER largest ones, so
// that a small country shows something too.

import { existsSync } from 'node:fs'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const RACINE = join(dirname(fileURLToPath(import.meta.url)), '..')
const CACHE = join(RACINE, 'scripts', '.cache', 'ne-master')
const SORTIE = join(RACINE, 'donnees', 'monde')
const BASE = 'https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson'

const MINIMUM = 150_000
const MAXIMUM = 15
const PLANCHER = 3

// Countries whose code differs between the two Natural Earth files.
const CODES = { SDS: 'SSD' } // South Sudan

// French names that Natural Earth gives in an older or English form.
const NOMS = {
  Kiev: 'Kyiv',
}

async function telecharger(fichier) {
  const chemin = join(CACHE, fichier)
  if (!existsSync(chemin)) {
    process.stdout.write(`  téléchargement ${fichier}… `)
    const reponse = await fetch(`${BASE}/${fichier}`)
    if (!reponse.ok) throw new Error(`${fichier} : ${reponse.status}`)
    await mkdir(CACHE, { recursive: true })
    await writeFile(chemin, Buffer.from(await reponse.arrayBuffer()))
    console.log('ok')
  }
  return JSON.parse(await readFile(chemin, 'utf8'))
}

const arrondi = (n) => Math.round(n * 1000) / 1000

// The capital is left out: the map already shows it. Matched by position,
// since names differ between files (Kiev / Kyiv).
const proche = (a, b) => Math.abs(a[0] - b[0]) < 0.05 && Math.abs(a[1] - b[1]) < 0.05

async function principal() {
  console.log('Villes des pays actuels (Natural Earth)')
  const { pays } = JSON.parse(await readFile(join(SORTIE, 'pays.json'), 'utf8'))
  const lieux = await telecharger('ne_10m_populated_places.geojson')

  const parPays = new Map()
  for (const f of lieux.features) {
    const p = f.properties
    if (!parPays.has(p.ADM0_A3)) parPays.set(p.ADM0_A3, [])
    parPays.get(p.ADM0_A3).push(p)
  }

  const villes = {}
  let total = 0
  for (const etat of pays) {
    const candidates = (parPays.get(CODES[etat.iso] ?? etat.iso) ?? [])
      .filter((p) => !proche([p.LONGITUDE, p.LATITUDE], etat.capitale.coords))
      .sort((a, b) => b.POP_MAX - a.POP_MAX)
    const gardees = candidates.filter((p, i) => i < PLANCHER || p.POP_MAX >= MINIMUM)
    if (gardees.length === 0) continue
    villes[etat.iso] = gardees.slice(0, MAXIMUM).map((p) => {
      const nom = p.NAME_FR || p.NAME
      return {
        nom: NOMS[nom] ?? nom,
        coords: [arrondi(p.LONGITUDE), arrondi(p.LATITUDE)],
        population: p.POP_MAX,
      }
    })
    total += villes[etat.iso].length
  }

  const json = {
    source: 'Natural Earth (domaine public), https://www.naturalearthdata.com/',
    villes,
  }
  const texte = JSON.stringify(json) + '\n'
  await writeFile(join(SORTIE, 'villes.json'), texte)
  console.log(
    `  ${total} villes dans ${Object.keys(villes).length} pays : ${(texte.length / 1024).toFixed(0)} Ko`,
  )
}

await principal()

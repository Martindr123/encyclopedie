// Prepares today's world: countries, their borders and their capitals.
//
//   npm run monde
//
// Source: Natural Earth (public domain), the same project as the base map.
// Writes into donnees/monde/:
// - pays.geojson: today's borders, shown on the map from 2013 on;
// - pays.json: the 197 states of the capitals quiz, with their capital,
//   continent and the point where their name is written, names in French;
// - lignees.json: for each state, which territory of the historical maps held
//   its capital at each snapshot (the backbone of the country's timeline).
//   Run `npm run donnees` first.
//
// Which countries? The 193 members of the United Nations, plus the Vatican,
// Palestine, Kosovo and Taiwan. Somaliland and Northern Cyprus are left out.
// When a country has several capitals, CAPITALES_CHOISIES below says which one.

import { existsSync } from 'node:fs'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import mapshaper from 'mapshaper'

const RACINE = join(dirname(fileURLToPath(import.meta.url)), '..')
const CACHE = join(RACINE, 'scripts', '.cache', 'ne-master')
const SORTIE = join(RACINE, 'donnees', 'monde')
const BASE = 'https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson'

// Not counted as states in the quiz.
const EXCLUS = new Set(['SOL', 'CYN']) // Somaliland, Northern Cyprus
// Counted as states although Natural Earth files them otherwise.
const AJOUTES = new Set(['PSX']) // Palestine

// Countries with several capitals (or none in Natural Earth): the one asked
// in the quiz. Names are Natural Earth's English names.
const CAPITALES_CHOISIES = {
  NLD: 'Amsterdam',
  BOL: 'Sucre',
  ZAF: 'Pretoria',
  CIV: 'Yamoussoukro',
  BEN: 'Porto-Novo',
  TZA: 'Dodoma',
  LKA: 'Sri Jayawardenepura Kotte',
  MYS: 'Kuala Lumpur',
  MMR: 'Naypyidaw',
  NGA: 'Abuja',
  SWZ: 'Mbabane',
  ISR: 'Jerusalem',
  PHL: 'Manila',
  JPN: 'Tokyo',
  CHL: 'Santiago',
  MAR: 'Rabat',
  SDS: 'Juba',
  // Seat of the Palestinian government.
  PSX: 'Ramallah',
}
// Capitals missing from Natural Earth, or moved since.
const CAPITALES_AJOUTEES = {
  NRU: { nom: 'Yaren', coords: [166.921, -0.547], wikidata: 'Q31026' },
  PLW: { nom: 'Ngerulmud', coords: [134.624, 7.501], wikidata: 'Q33799' },
}

// French names that Natural Earth gives in a longer or older form.
const NOMS = {
  CHN: 'Chine',
  FSM: 'Micronésie',
}
const NOMS_DE_CAPITALES = {
  Noursoultan: 'Astana',
  Kiev: 'Kyiv',
  Asuncion: 'Asunción',
  'Sri Jayawardenapura': 'Sri Jayawardenapura Kotte',
}
// Continent used by the quiz when it differs from Natural Earth's.
const CONTINENTS_CHOISIS = { CYP: 'Europe' }

const FRONTIERES = join(RACINE, 'donnees', 'frontieres')

// --- Point in polygon (for the lineages) ---------------------------------------

function dansAnneau([x, y], anneau) {
  let dedans = false
  for (let i = 0, j = anneau.length - 1; i < anneau.length; j = i++) {
    const [xi, yi] = anneau[i]
    const [xj, yj] = anneau[j]
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) dedans = !dedans
  }
  return dedans
}
function dansPolygone(point, anneaux) {
  return dansAnneau(point, anneaux[0]) && !anneaux.slice(1).some((a) => dansAnneau(point, a))
}
function contient(geometrie, point) {
  if (geometrie.type === 'Polygon') return dansPolygone(point, geometrie.coordinates)
  if (geometrie.type === 'MultiPolygon')
    return geometrie.coordinates.some((p) => dansPolygone(point, p))
  return false
}

// A capital on the coast may fall just outside simplified borders: look a few
// kilometres around it too.
const AUTOUR = [
  [0, 0],
  [0.1, 0],
  [-0.1, 0],
  [0, 0.1],
  [0, -0.1],
  [0.25, 0.25],
  [-0.25, 0.25],
  [0.25, -0.25],
  [-0.25, -0.25],
]

/**
 * For each state: the territory holding its capital at each snapshot, merged
 * into periods. A period runs from its first snapshot to the year before the
 * next different one; `cle` is the territory's name on the maps (its ruling
 * power when it has one), null when no state is drawn there.
 */
async function lignees(etats) {
  const { instantanes } = JSON.parse(await readFile(join(FRONTIERES, 'index.json'), 'utf8'))
  const cartes = []
  for (const { annee, fichier } of instantanes) {
    const geo = JSON.parse(await readFile(join(RACINE, 'donnees', fichier), 'utf8'))
    cartes.push({ annee, features: geo.features.filter((f) => f.properties.nom) })
  }
  const resultat = {}
  for (const etat of etats) {
    const periodes = []
    for (const { annee, features } of cartes) {
      let cle = null
      for (const [dx, dy] of AUTOUR) {
        const point = [etat.capitale.coords[0] + dx, etat.capitale.coords[1] + dy]
        const f = features.find((f) => contient(f.geometry, point))
        if (f) {
          cle = f.properties.souverain ?? f.properties.nom
          break
        }
      }
      const derniere = periodes.at(-1)
      if (derniere && derniere.cle === cle) continue
      if (derniere) derniere.fin = annee - 1
      periodes.push({ debut: annee, fin: null, cle })
    }
    resultat[etat.iso] = periodes
  }
  return resultat
}

const CONTINENTS = {
  Africa: 'Afrique',
  Asia: 'Asie',
  Europe: 'Europe',
  'North America': 'Amérique du Nord',
  'South America': 'Amérique du Sud',
  Oceania: 'Océanie',
}

// Island states in "Seven seas" are placed by their UN region.
function continent(p) {
  if (CONTINENTS_CHOISIS[p.ADM0_A3]) return CONTINENTS_CHOISIS[p.ADM0_A3]
  if (CONTINENTS[p.CONTINENT]) return CONTINENTS[p.CONTINENT]
  if (p.REGION_UN === 'Americas')
    return p.SUBREGION === 'South America' ? 'Amérique du Sud' : 'Amérique du Nord'
  return CONTINENTS[p.REGION_UN] ?? null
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
function arrondir(valeur) {
  if (typeof valeur === 'number') return arrondi(valeur)
  if (Array.isArray(valeur)) return valeur.map(arrondir)
  return valeur
}

// French names start with a capital letter on the map ("îles Féroé" -> "Îles Féroé").
const majuscule = (s) => (s ? s[0].toUpperCase() + s.slice(1) : s)
const nomFrancais = (p) => NOMS[p.ADM0_A3] ?? majuscule(p.NAME_FR)

function estUnEtat(p) {
  if (EXCLUS.has(p.ADM0_A3)) return false
  if (AJOUTES.has(p.ADM0_A3)) return true
  return (
    p.ADMIN === p.SOVEREIGNT &&
    ['Sovereign country', 'Country', 'Sovereignty', 'Disputed'].includes(p.TYPE)
  )
}

async function principal() {
  console.log('Monde actuel (Natural Earth)')
  const pays = await telecharger('ne_50m_admin_0_countries.geojson')
  const lieux = await telecharger('ne_10m_populated_places.geojson')

  // French name of each sovereign state, to name the power ruling a dependency.
  const nomDuSouverain = new Map()
  const couleurDuSouverain = new Map()
  for (const f of pays.features) {
    const p = f.properties
    if (p.ADMIN === p.SOVEREIGNT) {
      nomDuSouverain.set(p.SOVEREIGNT, nomFrancais(p))
      couleurDuSouverain.set(p.SOVEREIGNT, p.MAPCOLOR9)
    }
  }

  // --- Capitals ----------------------------------------------------------------
  const capitales = lieux.features.filter((f) =>
    /^Admin-0 (region )?capital/.test(f.properties.FEATURECLA),
  )
  const versCapitale = (f) => ({
    nom: NOMS_DE_CAPITALES[f.properties.NAME_FR] ?? (f.properties.NAME_FR || f.properties.NAME),
    coords: [arrondi(f.properties.LONGITUDE), arrondi(f.properties.LATITUDE)],
    wikidata: f.properties.WIKIDATAID ?? null,
  })
  function capitaleDe(p) {
    if (CAPITALES_AJOUTEES[p.ADM0_A3]) return CAPITALES_AJOUTEES[p.ADM0_A3]
    const choisie = CAPITALES_CHOISIES[p.ADM0_A3]
    if (choisie) {
      const f = capitales.find((c) => c.properties.NAME === choisie)
      if (!f) throw new Error(`Capitale introuvable : ${choisie}`)
      return versCapitale(f)
    }
    const candidates = capitales.filter(
      (c) => c.properties.ADM0_A3 === p.ADM0_A3 && c.properties.FEATURECLA === 'Admin-0 capital',
    )
    if (candidates.length !== 1) {
      throw new Error(
        `${p.ADMIN} : ${candidates.length} capitales, à choisir dans CAPITALES_CHOISIES`,
      )
    }
    return versCapitale(candidates[0])
  }

  // --- States of the quiz --------------------------------------------------------
  const etats = pays.features
    .map((f) => f.properties)
    .filter(estUnEtat)
    .map((p) => ({
      iso: p.ADM0_A3,
      nom: nomFrancais(p),
      continent: continent(p),
      capitale: capitaleDe(p),
      wikidata: p.WIKIDATAID ?? null,
      // Where Natural Earth writes the country's name (inside its main land).
      etiquette: [arrondi(p.LABEL_X), arrondi(p.LABEL_Y)],
    }))
    .sort((a, b) => a.nom.localeCompare(b.nom, 'fr'))

  // --- Borders -------------------------------------------------------------------
  for (const f of pays.features) {
    const p = f.properties
    const etat = estUnEtat(p)
    const souverain = etat ? null : (nomDuSouverain.get(p.SOVEREIGNT) ?? null)
    f.properties = {
      nom: nomFrancais(p),
      souverain: souverain === nomFrancais(p) ? null : souverain,
      ensemble: null,
      precision: 3,
      // Natural Earth's colours are chosen so that neighbours always differ.
      teinte:
        ((etat ? p.MAPCOLOR9 : (couleurDuSouverain.get(p.SOVEREIGNT) ?? p.MAPCOLOR9)) - 1) % 12,
      iso: etat ? p.ADM0_A3 : null,
      wikidata: p.WIKIDATAID ?? null,
    }
  }
  const sortie = await mapshaper.applyCommands(
    '-i entree.json -simplify 12% weighted keep-shapes -filter-slivers -o sortie.json',
    { 'entree.json': JSON.stringify(pays) },
  )
  const frontieres = JSON.parse(sortie['sortie.json'])
  frontieres.features = frontieres.features.filter((f) => f.geometry)
  for (const f of frontieres.features) f.geometry.coordinates = arrondir(f.geometry.coordinates)

  await mkdir(SORTIE, { recursive: true })
  const geojson = JSON.stringify(frontieres)
  await writeFile(join(SORTIE, 'pays.geojson'), geojson)
  const json = {
    source: 'Natural Earth (domaine public), https://www.naturalearthdata.com/',
    pays: etats,
  }
  await writeFile(join(SORTIE, 'pays.json'), JSON.stringify(json, null, 1) + '\n')

  const lignes = await lignees(etats)
  await writeFile(join(SORTIE, 'lignees.json'), JSON.stringify(lignes) + '\n')
  const taille = JSON.stringify(lignes).length
  console.log(`  lignées : ${(taille / 1024).toFixed(0)} Ko`)

  const parContinent = {}
  for (const e of etats) parContinent[e.continent] = (parContinent[e.continent] ?? 0) + 1
  console.log(`  ${etats.length} pays :`, parContinent)
  console.log(`  frontières : ${(geojson.length / 1024).toFixed(0)} Ko`)
}

await principal()

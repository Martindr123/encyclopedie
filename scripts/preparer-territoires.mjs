// Prepares the territory fiches: for each main territory of the border maps,
// its Wikidata entity, its capitals through time and the introduction of its
// French Wikipedia article, stored in the app so they can be read offline.
//
//   npm run territoires
//
// Today's countries (donnees/monde/pays.json, from npm run monde) are added
// too, so each country's timeline starts with a summary of the country itself.
//
// 1. Lists the territories of donnees/frontieres/ worth a fiche (see SELECTION).
// 2. Links each one to Wikidata: by hand in donnees/territoires/correspondances.yaml,
//    otherwise by a name search checked against the territory's dates.
// 3. Downloads capitals (Wikidata, CC0) and article introductions (Wikipedia, CC BY-SA).
// 4. Writes donnees/territoires/territoires.json (served by the app) and
//    donnees/territoires/A-VERIFIER.md (automatic links to review).
//
// Answers from Wikimedia are kept in scripts/.cache/wikimedia/, so running the
// script again only asks for what is new. Delete that folder to refresh everything.

import { createHash } from 'node:crypto'
import { existsSync } from 'node:fs'
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parse } from 'yaml'

const RACINE = join(dirname(fileURLToPath(import.meta.url)), '..')
const FRONTIERES = join(RACINE, 'donnees', 'frontieres')
const DOSSIER = join(RACINE, 'donnees', 'territoires')
const CACHE = join(RACINE, 'scripts', '.cache', 'wikimedia')

// Wikimedia asks automated clients to say who they are and to go slowly.
const ENTETES = { 'User-Agent': 'encyclopedie-app/0.1 (personal offline atlas)' }
const PAUSE_MS = 2000
// When Wikimedia says "too many requests", wait longer and longer before retrying.
const ATTENTES_S = [5, 15, 30, 60, 120, 120]

// --- Which territories get a fiche ------------------------------------------

// Cultures and ways of life (e.g. "Amazon hunter-gatherers") are not states.
const CULTURES =
  /hunter|gatherer|farmers|herders|peoples|cultures|tribes|fishers|fichers|nomad|pastoral|foragers|chiefdoms|societies|confederation of|horticulturalists|villages/i
// Empires and kingdoms count even when they appear in few snapshots.
const ETATS = /empire|kingdom|caliphate|sultanate|dynasty|khanate|emirate|shogunate/i
// Every state in a country's timeline counts too (donnees/monde/lignees.json).
const SELECTION = (nom, nombreInstantanes, frises) =>
  !CULTURES.test(nom) && (nombreInstantanes >= 10 || ETATS.test(nom) || frises.has(nom))

// An automatic link is doubtful when the entity starts or ends this many years
// away from the territory's presence on the maps.
const MARGE_DATES = 150

// Longest summary kept (characters), cut at the end of a paragraph.
const LONGUEUR_RESUME = 2200

// --- Wikimedia requests, cached on disk -------------------------------------

const pause = (ms) => new Promise((r) => setTimeout(r, ms))

async function demander(base, parametres) {
  const url = `${base}?${new URLSearchParams({ format: 'json', ...parametres })}`
  const fichier = join(CACHE, createHash('sha1').update(url).digest('hex') + '.json')
  if (existsSync(fichier)) return JSON.parse(await readFile(fichier, 'utf8'))
  await pause(PAUSE_MS)
  for (const attente of [0, ...ATTENTES_S]) {
    if (attente) {
      process.stdout.write(` (Wikimedia demande de ralentir : pause de ${attente} s)`)
      await pause(attente * 1000)
    }
    let texte
    try {
      texte = await (await fetch(url, { headers: ENTETES })).text()
    } catch {
      continue // Network hiccup: wait and try again.
    }
    let json
    try {
      json = JSON.parse(texte)
    } catch {
      continue // Too many requests: wait longer and try again.
    }
    if (json.error) throw new Error(`${url} : ${json.error.info}`)
    await mkdir(CACHE, { recursive: true })
    await writeFile(fichier, JSON.stringify(json))
    return json
  }
  throw new Error(`Wikimedia ne répond pas : ${url}`)
}

const wikidata = (p) => demander('https://www.wikidata.org/w/api.php', p)

/** Grouped query on Wikidata's query service (one request for many names). */
async function sparql(requete) {
  const fichier = join(CACHE, createHash('sha1').update(requete).digest('hex') + '.json')
  if (existsSync(fichier)) return JSON.parse(await readFile(fichier, 'utf8'))
  for (const attente of [0, ...ATTENTES_S]) {
    await pause(attente ? attente * 1000 : PAUSE_MS)
    const reponse = await fetch('https://query.wikidata.org/sparql', {
      method: 'POST',
      headers: {
        ...ENTETES,
        'Content-Type': 'application/x-www-form-urlencoded',
        Accept: 'application/sparql-results+json',
      },
      body: new URLSearchParams({ query: requete }),
    })
    if (!reponse.ok) continue
    const json = await reponse.json()
    await mkdir(CACHE, { recursive: true })
    await writeFile(fichier, JSON.stringify(json))
    return json
  }
  throw new Error('Le service de requêtes Wikidata ne répond pas')
}

/**
 * Entities whose English name or alias is exactly one of these names and that
 * have a French Wikipedia article. 50 names per query.
 */
async function parNomsExacts(noms) {
  const trouves = new Map()
  for (const paquet of paquets(noms, 50)) {
    const valeurs = paquet.map((n) => `"${n.replaceAll('\\', '\\\\').replaceAll('"', '\\"')}"@en`)
    const r = await sparql(`SELECT ?nom ?item WHERE {
      VALUES ?nom { ${valeurs.join(' ')} }
      { ?item rdfs:label ?nom } UNION { ?item skos:altLabel ?nom }
      ?article schema:about ?item ; schema:isPartOf <https://fr.wikipedia.org/> .
    }`)
    for (const b of r.results.bindings) {
      const nom = b.nom.value
      const id = b.item.value.split('/').pop()
      if (!trouves.has(nom)) trouves.set(nom, [])
      if (!trouves.get(nom).includes(id)) trouves.get(nom).push(id)
    }
  }
  return trouves
}
const wikipedia = (p) => demander('https://fr.wikipedia.org/w/api.php', p)

function paquets(liste, taille) {
  const resultat = []
  for (let i = 0; i < liste.length; i += taille) resultat.push(liste.slice(i, i + taille))
  return resultat
}

/** Wikidata entities by id, 50 per request. */
async function entites(ids, props = 'claims|sitelinks|labels') {
  const toutes = {}
  for (const paquet of paquets([...new Set(ids)], 50)) {
    const r = await wikidata({
      action: 'wbgetentities',
      ids: paquet.join('|'),
      props,
      languages: 'fr|en',
      sitefilter: 'frwiki',
    })
    Object.assign(toutes, r.entities)
  }
  return toutes
}

// --- Reading Wikidata claims ------------------------------------------------

/** "+1453-05-29T00:00:00Z" -> 1453 ; "-0027-01-01T00:00:00Z" -> -27 (no year 0). */
function annee(temps) {
  const m = temps?.match(/^([+-])(\d+)-/)
  if (!m) return undefined
  const a = Number(m[2])
  return a === 0 ? undefined : m[1] === '-' ? -a : a
}

const valeur = (snak) => snak?.datavalue?.value
const qualificatif = (declaration, p) => annee(valeur(declaration.qualifiers?.[p]?.[0])?.time)

function premiereAnnee(entite, p) {
  const declaration = entite.claims?.[p]?.find((d) => d.rank !== 'deprecated')
  return declaration ? annee(valeur(declaration.mainsnak)?.time) : undefined
}

const libelle = (entite) => entite?.labels?.fr?.value ?? entite?.labels?.en?.value

/**
 * Share (0 to 1) of the territory's presence on the maps covered by the entity's
 * dates, with a margin: the maps are approximate and states rarely begin or end
 * on a precise year.
 */
function recouvrement(entite, annees) {
  const debut = (premiereAnnee(entite, 'P571') ?? -Infinity) - MARGE_DATES
  const fin = (premiereAnnee(entite, 'P576') ?? Infinity) + MARGE_DATES
  const premiere = annees[0]
  const derniere = annees.at(-1)
  if (premiere === derniere) return premiere >= debut && premiere <= fin ? 1 : 0
  return Math.max(0, Math.min(derniere, fin) - Math.max(premiere, debut)) / (derniere - premiere)
}

// Something that can have a capital and dates: a state, not a town or a film.
const ressembleAUnEtat = (e) => !!(e.claims?.P36 || e.claims?.P571 || e.claims?.P576)

// --- 1. Territories of the maps ---------------------------------------------

/** Names of the maps that appear in a country's timeline (empty before npm run monde). */
async function nomsDesFrises() {
  const chemin = join(RACINE, 'donnees', 'monde', 'lignees.json')
  if (!existsSync(chemin)) return new Set()
  const lignees = JSON.parse(await readFile(chemin, 'utf8'))
  return new Set(
    Object.values(lignees)
      .flat()
      .map((p) => p.cle)
      .filter(Boolean),
  )
}

async function lireTerritoires() {
  const frises = await nomsDesFrises()
  const annees = new Map()
  for (const fichier of (await readdir(FRONTIERES)).filter((f) => f.endsWith('.geojson'))) {
    const annee = Number(fichier.replace('.geojson', ''))
    const carte = JSON.parse(await readFile(join(FRONTIERES, fichier), 'utf8'))
    for (const { properties: p } of carte.features) {
      const nom = p.souverain ?? p.nom
      if (!nom) continue
      if (!annees.has(nom)) annees.set(nom, new Set())
      annees.get(nom).add(annee)
    }
  }
  return new Map(
    [...annees]
      .map(([nom, a]) => [nom, [...a].sort((x, y) => x - y)])
      .filter(([nom, a]) => SELECTION(nom, a.length, frises))
      .sort(([a], [b]) => a.localeCompare(b)),
  )
}

// --- 2. Links to Wikidata ---------------------------------------------------

/**
 * Manual corrections. Each name maps to a Wikidata id, to "ignorer", or to a
 * list of periods with their own id (e.g. France: kingdom until 1791).
 */
async function lireCorrections() {
  const chemin = join(DOSSIER, 'correspondances.yaml')
  const brut = existsSync(chemin) ? (parse(await readFile(chemin, 'utf8')) ?? {}) : {}
  const corrections = new Map()
  for (const [nom, v] of Object.entries(brut)) {
    if (v === 'ignorer') corrections.set(nom, [])
    else if (typeof v === 'string') corrections.set(nom, [{ wikidata: v }])
    else corrections.set(nom, v)
  }
  return corrections
}

/** French names of the territories of the maps (donnees/territoires/noms.yaml). */
async function lireNoms() {
  const chemin = join(DOSSIER, 'noms.yaml')
  return existsSync(chemin) ? (parse(await readFile(chemin, 'utf8')) ?? {}) : {}
}

/** Wikidata items found by a full-text search (finds "Hafsid dynasty" for "Hafsid Caliphate"). */
async function chercherTexte(nom) {
  const r = await wikidata({ action: 'query', list: 'search', srsearch: nom, srlimit: '7' })
  return r.query.search.map((s) => s.title)
}

/** Wikidata ids whose names match, best first. */
async function chercher(nom) {
  const r = await wikidata({
    action: 'wbsearchentities',
    search: nom,
    language: 'en',
    type: 'item',
    limit: '7',
  })
  return r.search.map((s) => s.id)
}

// Below this share of dates in common, a candidate is not linked at all;
// below the second one, it is linked but listed for review.
const RECOUVREMENT_MINIMUM = 0.15
const RECOUVREMENT_SUR = 0.7

/**
 * The best candidate: a state with a French article whose dates cover the
 * territory's presence on the maps. Ties are broken by an exact English name,
 * then a known capital.
 */
function choisir(nom, ids, candidats, annees) {
  const notes = ids
    .map((id) => candidats[id])
    .filter((e) => e?.sitelinks?.frwiki && ressembleAUnEtat(e))
    .map((e) => {
      const dates = recouvrement(e, annees)
      const memeNom = e.labels?.en?.value === nom ? 0.3 : 0
      return { e, dates, note: dates + memeNom + (e.claims?.P36 ? 0.2 : 0) }
    })
    .sort((a, b) => b.note - a.note)
  const meilleur = notes.find((n) => n.dates >= RECOUVREMENT_MINIMUM)
  if (!meilleur) {
    return notes[0]
      ? { suggestion: notes[0].e.id, douteux: 'aucune entité aux bonnes dates' }
      : { douteux: ids.length ? 'aucun État avec un article en français' : 'introuvable' }
  }
  if (meilleur.dates < RECOUVREMENT_SUR) {
    return { wikidata: meilleur.e.id, douteux: 'dates en partie différentes' }
  }
  return { wikidata: meilleur.e.id }
}

// --- 3. Capitals and summaries ----------------------------------------------

function capitales(entite) {
  return (entite.claims?.P36 ?? [])
    .filter((d) => d.rank !== 'deprecated' && valeur(d.mainsnak)?.id)
    .map((d) => ({
      id: valeur(d.mainsnak).id,
      debut: qualificatif(d, 'P580'),
      fin: qualificatif(d, 'P582'),
      principale: d.rank === 'preferred' || undefined,
    }))
}

/** States this one replaced (P1365) and was replaced by (P1366), by Wikidata id. */
function successions(entite) {
  const ids = (p) =>
    (entite.claims?.[p] ?? [])
      .filter((d) => d.rank !== 'deprecated' && valeur(d.mainsnak)?.id)
      .map((d) => valeur(d.mainsnak).id)
  const remplace = ids('P1365')
  const remplacePar = ids('P1366')
  return {
    ...(remplace.length && { remplace }),
    ...(remplacePar.length && { remplacePar }),
  }
}

/** Plain-text introduction, cleaned and shortened at the end of a paragraph. */
function resume(texte) {
  const paragraphes = texte
    .replace(/\(\s*[;,]?\s*\)/g, '') // parentheses emptied by the plain-text export
    .replace(/[ \t]+([,.])/g, '$1') // (French keeps its space before : and ;)
    .replace(/[ \t]{2,}/g, ' ')
    .split(/\n+/)
    .map((p) => p.trim())
    .filter(Boolean)
  const garde = [paragraphes[0]]
  for (const p of paragraphes.slice(1)) {
    if (garde.join('\n\n').length + p.length > LONGUEUR_RESUME) break
    garde.push(p)
  }
  return garde.join('\n\n')
}

async function introductions(titres) {
  const textes = new Map()
  for (const paquet of paquets([...new Set(titres)], 20)) {
    const r = await wikipedia({
      action: 'query',
      prop: 'extracts',
      exintro: '1',
      explaintext: '1',
      exlimit: '20',
      redirects: '1',
      titles: paquet.join('|'),
    })
    // The answer may use another title (normalised or redirected): follow it back.
    const vers = new Map()
    for (const { from, to } of [...(r.query.normalized ?? []), ...(r.query.redirects ?? [])]) {
      vers.set(from, to)
    }
    const parTitre = new Map(Object.values(r.query.pages).map((p) => [p.title, p.extract]))
    for (const titre of paquet) {
      let t = titre
      while (vers.has(t)) t = vers.get(t)
      if (parTitre.get(t)) textes.set(titre, resume(parTitre.get(t)))
    }
  }
  return textes
}

// --- 4. Output --------------------------------------------------------------

const urlArticle = (titre) =>
  `https://fr.wikipedia.org/wiki/${encodeURIComponent(titre.replaceAll(' ', '_'))}`

async function principal() {
  const territoires = await lireTerritoires()
  const corrections = await lireCorrections()
  console.log(`${territoires.size} territoires retenus, ${corrections.size} corrections manuelles.`)

  const liens = new Map() // name -> [{ wikidata, depuis?, jusqua? }]
  const aVerifier = []
  const etiquettes = new Map() // Wikidata id -> French name, for the report
  const automatiques = []
  // Exact names first, in grouped queries; a slower name search only for the
  // rest. Then all candidates are checked together (50 per request): Wikimedia
  // limits how often we may ask.
  const aChercher = [...territoires.keys()].filter((nom) => {
    if (!corrections.has(nom)) return true
    liens.set(nom, corrections.get(nom))
    return false
  })
  console.log('  recherche des noms exacts…')
  const recherches = await parNomsExacts(aChercher)
  const restants = aChercher.filter((nom) => !recherches.has(nom))
  let n = 0
  for (const nom of restants) {
    process.stdout.write(`\r  recherche approchée ${++n}/${restants.length}`.padEnd(44))
    recherches.set(nom, await chercher(nom))
  }
  console.log('\n  vérification des candidats…')
  let candidats = await entites([...recherches.values()].flat())
  let choix = new Map(
    [...recherches].map(([nom, ids]) => [nom, choisir(nom, ids, candidats, territoires.get(nom))]),
  )

  // Not found or doubtful: try a full-text search too, then choose again.
  const incertains = [...choix].filter(([, c]) => c.douteux).map(([nom]) => nom)
  n = 0
  for (const nom of incertains) {
    process.stdout.write(`\r  recherche plein texte ${++n}/${incertains.length}`.padEnd(48))
    const ids = [...new Set([...recherches.get(nom), ...(await chercherTexte(nom))])]
    recherches.set(nom, ids)
  }
  console.log()
  candidats = { ...candidats, ...(await entites(incertains.flatMap((nom) => recherches.get(nom)))) }
  for (const nom of incertains) {
    choix.set(nom, choisir(nom, recherches.get(nom), candidats, territoires.get(nom)))
  }

  for (const [nom, { wikidata: id, suggestion, douteux }] of choix) {
    if (id) liens.set(nom, [{ wikidata: id }])
    const entree = { nom, annees: territoires.get(nom), id: id ?? suggestion, lie: !!id, douteux }
    if (douteux) aVerifier.push(entree)
    else automatiques.push(entree)
  }
  for (const id of [...aVerifier, ...automatiques].map((e) => e.id).filter(Boolean)) {
    etiquettes.set(id, libelle(candidats[id]))
  }

  // Today's countries too, for the top of their timeline.
  const monde = JSON.parse(await readFile(join(RACINE, 'donnees', 'monde', 'pays.json'), 'utf8'))
  const ids = [
    ...[...liens.values()].flat().map((l) => l.wikidata),
    ...monde.pays.map((p) => p.wikidata).filter(Boolean),
  ]
  const etats = await entites(ids)
  const idsCapitales = Object.values(etats).flatMap((e) => capitales(e).map((c) => c.id))
  const villes = await entites(idsCapitales, 'claims|labels')
  const titres = Object.values(etats)
    .map((e) => e.sitelinks?.frwiki?.title)
    .filter(Boolean)
  const textes = await introductions(titres)

  const sortieEntites = {}
  for (const id of new Set(ids)) {
    const e = etats[id]
    if (!e || e.missing !== undefined) continue
    const titre = e.sitelinks?.frwiki?.title
    sortieEntites[id] = {
      nom: libelle(e) ?? titre ?? id,
      ...(titre && { article: urlArticle(titre), resume: textes.get(titre) }),
      debut: premiereAnnee(e, 'P571'),
      fin: premiereAnnee(e, 'P576'),
      ...successions(e),
      capitales: capitales(e)
        .map((c) => {
          const ville = villes[c.id]
          const position = valeur(
            ville?.claims?.P625?.find((d) => d.rank !== 'deprecated')?.mainsnak,
          )
          if (!position) return undefined
          const arrondi = (x) => Math.round(x * 1000) / 1000
          return {
            nom: libelle(ville) ?? c.id,
            coords: [arrondi(position.longitude), arrondi(position.latitude)],
            debut: c.debut,
            fin: c.fin,
            principale: c.principale,
          }
        })
        .filter(Boolean),
    }
  }

  const sortie = {
    sources: {
      wikidata: { lien: 'https://www.wikidata.org/', licence: 'CC0' },
      wikipedia: { lien: 'https://fr.wikipedia.org/', licence: 'CC BY-SA 4.0' },
    },
    genere: new Date().toISOString().slice(0, 10),
    territoires: Object.fromEntries(
      [...liens].filter(([, l]) => l.some((p) => sortieEntites[p.wikidata])),
    ),
    entites: sortieEntites,
    // French names of the map names without an entity (written by hand).
    noms: await lireNoms(),
  }
  await mkdir(DOSSIER, { recursive: true })
  await writeFile(join(DOSSIER, 'territoires.json'), JSON.stringify(sortie))

  // Report: what to check by hand.
  const ligne = ({ nom, annees, id, lie, douteux }) => {
    const lien = id ? `[${etiquettes.get(id) ?? id}](https://www.wikidata.org/wiki/${id})` : '—'
    return `| ${nom} | ${annees[0]} – ${annees.at(-1)} | ${lien}${id && !lie ? ' (non relié)' : ''} | ${douteux ?? ''} |`
  }
  const rapport = [
    '# Territoires à vérifier',
    '',
    `Généré par \`npm run territoires\` le ${sortie.genere}. Pour corriger un lien, ajouter le nom dans \`correspondances.yaml\`, puis relancer le script.`,
    '',
    `## Liens douteux ou manquants (${aVerifier.length})`,
    '',
    '| Nom sur la carte | Présent | Lien proposé | Raison |',
    '| --- | --- | --- | --- |',
    ...aVerifier.map(ligne),
    '',
    `## Liens automatiques (${automatiques.length})`,
    '',
    'À parcourir : la recherche par nom se trompe parfois même quand les dates concordent.',
    '',
    '| Nom sur la carte | Présent | Lien proposé | |',
    '| --- | --- | --- | --- |',
    ...automatiques.map(ligne),
    '',
  ].join('\n')
  await writeFile(join(DOSSIER, 'A-VERIFIER.md'), rapport)

  const avecCapitale = Object.values(sortieEntites).filter((e) => e.capitales.length).length
  const avecResume = Object.values(sortieEntites).filter((e) => e.resume).length
  const taille = Buffer.byteLength(JSON.stringify(sortie)) / 1024
  console.log(
    `${Object.keys(sortie.territoires).length} territoires reliés, ${avecResume} résumés, ` +
      `${avecCapitale} avec capitale ; ${aVerifier.length} à vérifier ; ${Math.round(taille)} Ko.`,
  )
}

await principal()

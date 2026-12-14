// Prepares the world timeline: the periods and events written by hand in
// donnees/frise/, completed with Wikidata (CC0).
//
//   npm run frise
//   npm run frise -- --sans-reperes   (faster: skips the events from Wikidata)
//
// 1. Reads donnees/frise/regions.yaml, periodes/*.yaml (one file per region)
//    and evenements.yaml, and checks them (unique ids, known regions, dates).
// 2. Finds the Wikidata entity of each French Wikipedia article.
// 3. Downloads, for each period: its capitals, its rulers (heads of state with
//    their dates) and its best-known events; and its dates on Wikidata, to
//    compare with mine.
// 4. Finds each period on the border maps (donnees/frontieres/), through the
//    links of donnees/territoires/territoires.json: the snapshot where it is
//    largest and its frame, so "Voir sur la carte" shows it at its height.
// 5. Writes donnees/frise/frise.json (read by the app) and
//    donnees/frise/A-VERIFIER.md (what to check by hand).

import { readFile, readdir, writeFile } from 'node:fs/promises'
import { basename, dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parse } from 'yaml'
import {
  annee,
  entites,
  libelle,
  paquets,
  premiereAnnee,
  qualificatif,
  sparql,
  urlArticle,
  valeur,
  wikidata,
} from './wikimedia.mjs'

const RACINE = join(dirname(fileURLToPath(import.meta.url)), '..')
const DOSSIER = join(RACINE, 'donnees', 'frise')
const FRONTIERES = join(RACINE, 'donnees', 'frontieres')
const TERRITOIRES = join(RACINE, 'donnees', 'territoires', 'territoires.json')

// Dates on Wikidata this far from mine are listed in A-VERIFIER.md.
const ECART_DATES = 40
// Events kept per period: the best known (most Wikipedia articles).
const EVENEMENTS_PAR_PERIODE = 12
const ARTICLES_MINIMUM = 12
// What Wikidata files under a country without being a historical event:
// sport, contests, currencies, regions, accidents, institutions… Matched
// against the French name; add a word here to remove a wrong landmark.
const HORS_SUJET = new RegExp(
  [
    'jeux (olympiques|paralympiques|asiatiques|de l)',
    'aux jeux',
    'tableau des médailles',
    'coupe (du monde|des confédérations|d.asie)',
    'copa ',
    'championnat',
    'eurovision',
    '^miss ',
    'universit',
    '^institut',
    '^vol ',
    'accident',
    'bousculade',
    'catastrophe ferroviaire',
    'sauvetage',
    'président d',
    '^pharaon$',
    '^(dollar|peso|rouble|roupie|riyal|réal|renminbi|livre turque|shekel|tugrik|dong|reichsmark|rentenmark|aureus)',
    '^(bretagne|bourgogne|aquitaine|nouvelle-aquitaine|île-de-france|centre-val de loire|al-andalus)$',
    '^(principat|dominat|turc ottoman|écriture |économie |art gothique|baroque )',
    '^église ',
    '^\\d+$',
    'dragon ball',
    'mercedes',
    '^şalom$',
    'convention du conseil',
    'grand prix',
    'ligue des champions',
    '^ours d.or$',
    '^main de dieu$',
    '^(astérix|kaist|the economist|yvelines|poitou-charentes|lagides)$',
    'éclipse',
    'élection',
    'dynastie égyptienne',
    'période intermédiaire',
    '^ère ',
    'pandémie de covid-19 (au|en) ',
    'festival',
    'zeitung',
    'intervision',
    '^aero',
    'airlines',
    'chute d.une grue',
    '^(basse|haute)-normandie$',
    '^(grand est|bourgogne-franche-comté|hauts-de-france|occitanie|normandie)$',
  ].join('|'),
  'i',
)

const slug = (texte) =>
  texte
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')

// --- 1. Reading and checking the hand-written files -------------------------

async function lire() {
  const { regions, ordreZones, eres } = parse(await readFile(join(DOSSIER, 'regions.yaml'), 'utf8'))
  const idsRegions = new Set(regions.map((r) => r.id))
  const erreurs = []

  const periodes = []
  for (const fichier of (await readdir(join(DOSSIER, 'periodes'))).sort()) {
    if (!fichier.endsWith('.yaml')) continue
    const region = basename(fichier, '.yaml')
    if (!idsRegions.has(region)) erreurs.push(`${fichier} : région inconnue`)
    for (const p of parse(await readFile(join(DOSSIER, 'periodes', fichier), 'utf8'))) {
      periodes.push({ ...p, region })
    }
  }
  const evenements = parse(await readFile(join(DOSSIER, 'evenements.yaml'), 'utf8')).map((e) => ({
    ...e,
    id: e.id ?? slug(e.nom),
  }))

  const ids = new Set()
  for (const x of [...periodes, ...evenements]) {
    if (ids.has(x.id)) erreurs.push(`${x.id} : id en double`)
    ids.add(x.id)
    if (!idsRegions.has(x.region)) erreurs.push(`${x.id} : région inconnue (${x.region})`)
    if (!Number.isInteger(x.debut) || x.debut === 0) erreurs.push(`${x.id} : début invalide`)
    if (x.fin !== undefined && (!Number.isInteger(x.fin) || x.fin < x.debut)) {
      erreurs.push(`${x.id} : fin invalide`)
    }
    if (![1, 2, 3].includes(x.niveau)) erreurs.push(`${x.id} : niveau invalide (1, 2 ou 3)`)
  }
  const idsPeriodes = new Set(periodes.map((p) => p.id))
  for (const p of periodes) {
    if (!['etat', 'civilisation', 'periode'].includes(p.type)) erreurs.push(`${p.id} : type ?`)
    for (const cle of ['parent', 'suite']) {
      if (p[cle] && !idsPeriodes.has(p[cle])) erreurs.push(`${p.id} : ${cle} inconnu (${p[cle]})`)
    }
    if (!p.essentiel?.length) erreurs.push(`${p.id} : pas d'essentiel`)
    // A " : " in an unquoted YAML line turns the sentence into a key: quote it.
    if (p.essentiel?.some((e) => typeof e !== 'string')) {
      erreurs.push(`${p.id} : une phrase de l'essentiel contient « : » sans guillemets`)
    }
  }
  if (erreurs.length) throw new Error('À corriger :\n' + erreurs.join('\n'))
  return { regions, ordreZones, eres, periodes, evenements }
}

// --- 2. From French Wikipedia articles to Wikidata entities -----------------

/** Title -> { wikidata, titre } (the article's real title, after redirects). */
async function entitesDesArticles(titres) {
  const trouves = new Map()
  for (const paquet of paquets([...new Set(titres)], 50)) {
    const r = await wikidata({
      action: 'wbgetentities',
      sites: 'frwiki',
      titles: paquet.join('|'),
      props: 'sitelinks',
      sitefilter: 'frwiki',
      redirects: 'yes',
    })
    for (const e of Object.values(r.entities)) {
      if (e.missing !== undefined || !e.sitelinks?.frwiki) continue
      const titre = e.sitelinks.frwiki.title
      // The answer gives the target of redirects: match it back to what was asked.
      const demande = paquet.find((t) => t === titre) ?? null
      trouves.set(demande ?? titre, { wikidata: e.id, titre })
    }
    // Redirected titles are not named in the answer: ask them one by one.
    for (const t of paquet.filter((t) => !trouves.has(t))) {
      const seul = await wikidata({
        action: 'wbgetentities',
        sites: 'frwiki',
        titles: t,
        props: 'sitelinks',
        sitefilter: 'frwiki',
        redirects: 'yes',
        normalize: '1',
      })
      const e = Object.values(seul.entities)[0]
      if (e && e.missing === undefined && e.sitelinks?.frwiki) {
        trouves.set(t, { wikidata: e.id, titre: e.sitelinks.frwiki.title })
      }
    }
  }
  return trouves
}

// --- 3. Capitals, rulers and events -----------------------------------------

async function capitalesDe(entitesPeriodes) {
  const ids = Object.values(entitesPeriodes).flatMap((e) =>
    (e.claims?.P36 ?? []).map((d) => valeur(d.mainsnak)?.id).filter(Boolean),
  )
  const villes = await entites(ids, 'claims|labels')
  return (e) =>
    (e.claims?.P36 ?? [])
      .filter((d) => d.rank !== 'deprecated' && villes[valeur(d.mainsnak)?.id])
      .map((d) => {
        const ville = villes[valeur(d.mainsnak).id]
        const coords = valeur(ville.claims?.P625?.[0]?.mainsnak)
        return {
          nom: libelle(ville),
          ...(coords && {
            coords: [
              Math.round(coords.longitude * 1000) / 1000,
              Math.round(coords.latitude * 1000) / 1000,
            ],
          }),
          debut: qualificatif(d, 'P580'),
          fin: qualificatif(d, 'P582'),
        }
      })
      .filter((c) => c.nom && !/^Q\d+$/.test(c.nom))
}

/**
 * Heads of state: holders of the office named by "office held by head of
 * state" (P1906), and the heads of state listed on the entity itself (P35).
 */
async function souverains(ids) {
  const parEntite = new Map()
  for (const paquet of paquets(ids, 25)) {
    const valeurs = paquet.map((q) => `wd:${q}`).join(' ')
    const r = await sparql(`SELECT ?e ?chef ?chefLabel ?debut ?fin WHERE {
      VALUES ?e { ${valeurs} }
      { ?e wdt:P1906 ?poste . ?chef p:P39 ?st . ?st ps:P39 ?poste . }
      UNION { ?e p:P35 ?st . ?st ps:P35 ?chef . }
      OPTIONAL { ?st pq:P580 ?debut } OPTIONAL { ?st pq:P582 ?fin }
      SERVICE wikibase:label { bd:serviceParam wikibase:language "fr,en". }
    }`)
    for (const b of r.results.bindings) {
      const e = b.e.value.split('/').pop()
      const liste = parEntite.get(e) ?? []
      liste.push({
        id: b.chef.value.split('/').pop(),
        nom: b.chefLabel?.value,
        debut: annee(b.debut?.value && dateSparql(b.debut.value)),
        fin: annee(b.fin?.value && dateSparql(b.fin.value)),
      })
      parEntite.set(e, liste)
    }
  }
  return parEntite
}

/** SPARQL dates ("-0027-01-16T00:00:00Z", "1453-05-29T…") in Wikidata's API form. */
const dateSparql = (d) => (d.startsWith('-') ? d : `+${d}`)

/** Rulers within the period's dates, in order, without duplicates. */
function garderSouverains(liste, debut, fin) {
  const vus = new Set()
  return liste
    .filter((s) => s.nom && !/^Q\d+$/.test(s.nom) && s.debut !== undefined)
    .filter((s) => s.debut >= debut - 5 && s.debut <= (fin ?? 9999) + 1)
    .sort((a, b) => a.debut - b.debut || (a.fin ?? 9999) - (b.fin ?? 9999))
    .filter((s) => {
      const cle = `${s.id}-${s.debut}`
      if (vus.has(cle)) return false
      vus.add(cle)
      return true
    })
    .map(({ nom, debut, fin }) => ({ nom, debut, ...(fin !== undefined && { fin }) }))
}

/** Best-known dated events that took place in the state, or in which it took part. */
async function evenementsDe(ids) {
  const parEntite = new Map()
  const tropLourds = []
  // One state at a time: today's countries are the "country" of hundreds of
  // thousands of items, too many for one query about several states.
  for (const q of ids) {
    const r = await sparql(
      `SELECT ?e ?ev ?evLabel ?date ?n WHERE {
      VALUES ?e { wd:${q} }
      { ?ev wdt:P17 ?e } UNION { ?ev wdt:P710 ?e }
      { ?ev wdt:P585 ?date } UNION { ?ev wdt:P580 ?date }
      ?ev wikibase:sitelinks ?n . FILTER(?n >= ${ARTICLES_MINIMUM})
      ?article schema:about ?ev ; schema:isPartOf <https://fr.wikipedia.org/> .
      SERVICE wikibase:label { bd:serviceParam wikibase:language "fr". }
    }`,
      2,
    )
    if (!r) {
      tropLourds.push(q)
      continue
    }
    for (const b of r.results.bindings) {
      const e = b.e.value.split('/').pop()
      const liste = parEntite.get(e) ?? []
      liste.push({
        id: b.ev.value.split('/').pop(),
        nom: b.evLabel?.value,
        annee: annee(dateSparql(b.date.value)),
        articles: Number(b.n.value),
      })
      parEntite.set(e, liste)
    }
  }
  if (tropLourds.length) {
    console.log(`  sans repères Wikidata (requête trop lourde) : ${tropLourds.join(', ')}`)
  }
  return parEntite
}

/** The period's own events: dated within it, true events, the best-known first. */
function garderEvenements(liste, debut, fin, periodesConnues) {
  const vus = new Set()
  return (
    liste
      .filter((e) => e.nom && !/^Q\d+$/.test(e.nom) && e.annee !== undefined)
      // A period of the timeline (Goryeo, the New Kingdom…) is not an event.
      .filter((e) => !periodesConnues.has(e.id) && !HORS_SUJET.test(e.nom))
      .filter((e) => e.annee >= debut && e.annee <= (fin ?? 9999))
      .sort((a, b) => b.articles - a.articles || a.annee - b.annee)
      .filter((e) => {
        if (vus.has(e.id)) return false
        vus.add(e.id)
        return true
      })
      .slice(0, EVENEMENTS_PAR_PERIODE)
      .sort((a, b) => a.annee - b.annee)
      .map(({ id, nom, annee }) => ({ nom, annee, wikidata: id }))
  )
}

// --- 4. The periods on the border maps --------------------------------------

/** Bounding box of a GeoJSON geometry: [west, south, east, north]. */
function cadre(geometrie, cadreActuel = [Infinity, Infinity, -Infinity, -Infinity]) {
  const parcourir = (c) => {
    if (typeof c[0] === 'number') {
      cadreActuel[0] = Math.min(cadreActuel[0], c[0])
      cadreActuel[1] = Math.min(cadreActuel[1], c[1])
      cadreActuel[2] = Math.max(cadreActuel[2], c[0])
      cadreActuel[3] = Math.max(cadreActuel[3], c[1])
    } else c.forEach(parcourir)
  }
  parcourir(geometrie.coordinates)
  return cadreActuel
}

/** Rough area of a box, in square degrees corrected for latitude. */
const aire = ([o, s, e, n]) => (e - o) * (n - s) * Math.cos((((s + n) / 2) * Math.PI) / 180)

async function surLesCartes(periodes) {
  const territoires = JSON.parse(await readFile(TERRITOIRES, 'utf8'))
  // Wikidata id -> names on the maps, with the years each name stands for it.
  const noms = new Map()
  for (const [nom, liens] of Object.entries(territoires.territoires)) {
    for (const l of liens) {
      const liste = noms.get(l.wikidata) ?? []
      liste.push({ nom, depuis: l.depuis ?? -Infinity, jusqua: l.jusqua ?? Infinity })
      noms.set(l.wikidata, liste)
    }
  }
  const instantanes = (await readdir(FRONTIERES))
    .filter((f) => f.endsWith('.geojson'))
    .map((f) => Number(basename(f, '.geojson')))
    .sort((a, b) => a - b)
  const cartes = new Map()
  for (const a of instantanes) {
    cartes.set(a, JSON.parse(await readFile(join(FRONTIERES, `${a}.geojson`), 'utf8')))
  }

  const resultat = new Map()
  for (const p of periodes) {
    const liens = p.wikidata && noms.get(p.wikidata)
    if (!liens) continue
    let meilleur
    for (const a of instantanes) {
      if (a < p.debut || a > (p.fin ?? 9999)) continue
      const valables = new Set(
        liens.filter((l) => l.depuis <= a && a <= l.jusqua).map((l) => l.nom),
      )
      if (!valables.size) continue
      let boite
      for (const f of cartes.get(a).features) {
        const cle = f.properties.souverain ?? f.properties.nom
        if (f.geometry && valables.has(cle)) boite = cadre(f.geometry, boite)
      }
      if (boite && (!meilleur || aire(boite) > aire(meilleur.zone)))
        meilleur = { annee: a, zone: boite }
    }
    if (meilleur) {
      resultat.set(p.id, {
        annee: meilleur.annee,
        zone: meilleur.zone.map((x) => Math.round(x * 10) / 10),
      })
    }
  }
  return resultat
}

// --- 5. Output --------------------------------------------------------------

const sansVide = (o) =>
  Object.fromEntries(
    Object.entries(o).filter(([, v]) => v !== undefined && !(Array.isArray(v) && !v.length)),
  )

async function principal() {
  const { regions, ordreZones, eres, periodes, evenements } = await lire()
  console.log(`${periodes.length} périodes et ${evenements.length} événements lus.`)

  console.log('Articles Wikipédia et entités Wikidata…')
  const titreDe = (x) => x.wikipedia ?? x.nom
  const articles = await entitesDesArticles([...periodes, ...evenements].map(titreDe))
  const aVerifier = []
  for (const x of [...periodes, ...evenements]) {
    const a = articles.get(titreDe(x))
    if (!a) {
      aVerifier.push(`- **${x.nom}** (\`${x.id}\`) : article « ${titreDe(x)} » introuvable`)
      continue
    }
    x.wikidata = a.wikidata
    x.article = urlArticle(a.titre)
  }

  const ids = periodes.map((p) => p.wikidata).filter(Boolean)
  const details = await entites(ids, 'claims|labels')
  const capitales = await capitalesDe(details)
  console.log('Souverains…')
  const chefs = await souverains(ids)
  console.log('Événements…')
  const faits = process.argv.includes('--sans-reperes') ? new Map() : await evenementsDe(ids)
  console.log('Cartes…')
  const cartes = await surLesCartes(periodes)

  // Wikidata's dates, to catch my mistakes (or its own).
  for (const p of periodes) {
    const e = p.wikidata && details[p.wikidata]
    if (!e) continue
    const debut = premiereAnnee(e, 'P571') ?? premiereAnnee(e, 'P580')
    const fin = premiereAnnee(e, 'P576') ?? premiereAnnee(e, 'P582')
    const ecarts = []
    if (debut !== undefined && Math.abs(debut - p.debut) > ECART_DATES) {
      ecarts.push(`début ${p.debut} (Wikidata : ${debut})`)
    }
    if (fin !== undefined && p.fin !== undefined && Math.abs(fin - p.fin) > ECART_DATES) {
      ecarts.push(`fin ${p.fin} (Wikidata : ${fin})`)
    }
    if (ecarts.length) aVerifier.push(`- **${p.nom}** (${p.wikidata}) : ${ecarts.join(', ')}`)
  }

  // Periods and states the app already knows: never listed as events.
  const { entites: etats } = JSON.parse(await readFile(TERRITOIRES, 'utf8'))
  const periodesConnues = new Set([
    ...periodes.map((p) => p.wikidata).filter(Boolean),
    ...Object.keys(etats),
  ])

  const sortie = {
    sources: {
      redaction:
        "Périodes, dates et « L'essentiel » : rédigés pour l'app avec l'aide de Claude (IA), à relire.",
      wikidata: { lien: 'https://www.wikidata.org/', licence: 'CC0' },
      wikipedia: { lien: 'https://fr.wikipedia.org/', licence: 'CC BY-SA 4.0' },
    },
    regions,
    ordreZones,
    eres,
    periodes: periodes.map((p) => {
      const e = p.wikidata && details[p.wikidata]
      return sansVide({
        id: p.id,
        nom: p.nom,
        court: p.court,
        type: p.type,
        region: p.region,
        debut: p.debut,
        fin: p.fin ?? null,
        approx: p.approx || undefined,
        niveau: p.niveau,
        parent: p.parent,
        suite: p.suite,
        essentiel: p.essentiel,
        wikidata: p.wikidata,
        article: p.article,
        capitales: e ? capitales(e) : undefined,
        souverains: garderSouverains(chefs.get(p.wikidata) ?? [], p.debut, p.fin),
        evenements: garderEvenements(faits.get(p.wikidata) ?? [], p.debut, p.fin, periodesConnues),
        carte: cartes.get(p.id),
      })
    }),
    evenements: evenements.map((e) =>
      sansVide({
        id: e.id,
        nom: e.nom,
        debut: e.debut,
        fin: e.fin,
        approx: e.approx || undefined,
        region: e.region,
        niveau: e.niveau,
        resume: e.resume,
        coords: e.coords,
        wikidata: e.wikidata,
        article: e.article,
      }),
    ),
  }

  const json = JSON.stringify(sortie)
  await writeFile(join(DOSSIER, 'frise.json'), json)
  await writeFile(
    join(DOSSIER, 'A-VERIFIER.md'),
    `# Frise : à vérifier

Écrit par \`npm run frise\`. Les articles introuvables (corriger le champ \`wikipedia\`)
et les périodes dont les dates diffèrent de plus de ${ECART_DATES} ans de celles de Wikidata
(l'un des deux se trompe, ou ils ne parlent pas tout à fait de la même chose).

${aVerifier.join('\n') || 'Rien à signaler.'}
`,
  )
  const avec = (cle) => sortie.periodes.filter((p) => p[cle]).length
  console.log(
    `${avec('wikidata')} périodes reliées à Wikidata, ${avec('capitales')} avec capitale, ` +
      `${avec('souverains')} avec souverains, ${avec('evenements')} avec événements, ` +
      `${avec('carte')} sur les cartes ; ${aVerifier.length} points à vérifier ; ` +
      `${Math.round(json.length / 1024)} Ko.`,
  )
}

await principal()

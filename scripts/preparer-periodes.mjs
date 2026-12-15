// Prepares the periods written by hand in the countries' timelines: colonies,
// protectorates, mandates, provinces and Soviet republics, which the border
// maps draw in the colours of the ruling state (donnees/monde/periodes.yaml).
//
//   npm run periodes
//
// 1. Reads periodes.yaml and checks it: known countries, dates, periods in order.
// 2. Finds the Wikidata entity of each French Wikipedia article.
// 3. Downloads its capitals (Wikidata, CC0) and the introduction of the
//    article (Wikipedia, CC BY-SA), and compares the dates with Wikidata's.
// 4. Writes donnees/monde/periodes.json (read by the app) and
//    donnees/monde/A-VERIFIER-PERIODES.md (what to check by hand).

import { readFile, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parse } from 'yaml'
import {
  entites,
  entitesDesArticles,
  introductions,
  libelle,
  premiereAnnee,
  qualificatif,
  urlArticle,
  valeur,
} from './wikimedia.mjs'

const RACINE = join(dirname(fileURLToPath(import.meta.url)), '..')
const DOSSIER = join(RACINE, 'donnees', 'monde')

// Longest summary kept (characters), cut at the end of a paragraph.
const LONGUEUR_RESUME = 2200
// Dates further than this from Wikidata's are listed for checking.
const ECART_TOLERE = 2

const CHAMPS = new Set(['nom', 'debut', 'fin', 'statut', 'puissance', 'wikipedia'])

// --- 1. Read and check -------------------------------------------------------

async function lire() {
  const brut = parse(await readFile(join(DOSSIER, 'periodes.yaml'), 'utf8'))
  const monde = JSON.parse(await readFile(join(DOSSIER, 'pays.json'), 'utf8'))
  const pays = new Set(monde.pays.map((p) => p.iso))
  const erreurs = []
  for (const [iso, periodes] of Object.entries(brut)) {
    if (!pays.has(iso)) erreurs.push(`${iso} : pays inconnu (voir donnees/monde/pays.json)`)
    let avant
    for (const p of periodes) {
      const ou = `${iso}, ${p.nom}`
      for (const champ of Object.keys(p)) {
        if (!CHAMPS.has(champ)) erreurs.push(`${ou} : champ inconnu « ${champ} »`)
      }
      if (!p.nom || !p.statut) erreurs.push(`${ou} : nom et statut sont obligatoires`)
      if (!Number.isInteger(p.debut) || !Number.isInteger(p.fin) || p.fin < p.debut) {
        erreurs.push(`${ou} : debut et fin doivent être des années, debut avant fin`)
      }
      // A period may end the year the next one starts (independence mid-year).
      if (avant && p.debut < avant.fin)
        erreurs.push(`${ou} : commence avant la fin de ${avant.nom}`)
      avant = p
    }
  }
  if (erreurs.length) {
    console.error(erreurs.join('\n'))
    process.exit(1)
  }
  return brut
}

// --- 2 and 3. Wikidata and Wikipedia ----------------------------------------

function capitales(entite, villes) {
  const arrondi = (x) => Math.round(x * 1000) / 1000
  return (entite.claims?.P36 ?? [])
    .filter((d) => d.rank !== 'deprecated' && valeur(d.mainsnak)?.id)
    .map((d) => {
      const ville = villes[valeur(d.mainsnak).id]
      const position = valeur(ville?.claims?.P625?.find((x) => x.rank !== 'deprecated')?.mainsnak)
      if (!position) return undefined
      return {
        nom: libelle(ville),
        coords: [arrondi(position.longitude), arrondi(position.latitude)],
        debut: qualificatif(d, 'P580'),
        fin: qualificatif(d, 'P582'),
        principale: d.rank === 'preferred' || undefined,
      }
    })
    .filter(Boolean)
}

async function preparer() {
  const brut = await lire()
  const toutes = Object.entries(brut).flatMap(([iso, ps]) => ps.map((p) => ({ iso, ...p })))
  console.log(`${toutes.length} périodes lues, pour ${Object.keys(brut).length} pays.`)

  // wikipedia: false — no article deals with this period.
  const titreDe = (p) => (p.wikipedia === false ? undefined : (p.wikipedia ?? p.nom))
  const articles = await entitesDesArticles(toutes.map(titreDe).filter(Boolean))
  const aVerifier = []
  for (const p of toutes) {
    if (!titreDe(p)) continue
    const a = articles.get(titreDe(p))
    if (a) Object.assign(p, { wikidata: a.wikidata, titreArticle: a.titre })
    else aVerifier.push(`- **${p.iso}, ${p.nom}** : article « ${titreDe(p)} » introuvable`)
  }

  const details = await entites(toutes.map((p) => p.wikidata).filter(Boolean), 'claims|labels')
  const idsVilles = Object.values(details).flatMap((e) =>
    (e.claims?.P36 ?? []).map((d) => valeur(d.mainsnak)?.id).filter(Boolean),
  )
  const villes = await entites(idsVilles, 'claims|labels')
  console.log('  introductions Wikipédia…')
  const textes = await introductions(
    toutes.map((p) => p.titreArticle).filter(Boolean),
    LONGUEUR_RESUME,
  )

  const sortie = {}
  for (const p of toutes) {
    const e = p.wikidata && details[p.wikidata]
    if (e) {
      const natures = (e.claims?.P31 ?? []).map((d) => valeur(d.mainsnak)?.id)
      if (natures.includes('Q4167410')) {
        aVerifier.push(`- **${p.iso}, ${p.nom}** : « ${p.titreArticle} » est une page d'homonymie`)
      }
      for (const [moi, prop, quoi] of [
        [p.debut, 'P571', 'début'],
        [p.fin, 'P576', 'fin'],
      ]) {
        const wd = premiereAnnee(e, prop)
        if (wd !== undefined && Math.abs(wd - moi) > ECART_TOLERE) {
          aVerifier.push(`- **${p.iso}, ${p.nom}** : ${quoi} ${moi}, Wikidata ${wd}`)
        }
      }
    }
    ;(sortie[p.iso] ??= []).push({
      nom: p.nom,
      debut: p.debut,
      fin: p.fin,
      statut: p.statut,
      ...(p.puissance && { puissance: p.puissance }),
      ...(p.wikidata && { wikidata: p.wikidata }),
      ...(p.titreArticle && {
        article: urlArticle(p.titreArticle),
        resume: textes.get(p.titreArticle),
      }),
      capitales: e ? capitales(e, villes) : [],
    })
  }

  // --- 4. Output --------------------------------------------------------------
  await writeFile(
    join(DOSSIER, 'periodes.json'),
    JSON.stringify({
      sources: {
        textes: 'Périodes, dates et statuts écrits pour l’app (donnees/monde/periodes.yaml)',
        wikidata: { lien: 'https://www.wikidata.org/', licence: 'CC0' },
        wikipedia: { lien: 'https://fr.wikipedia.org/', licence: 'CC BY-SA 4.0' },
      },
      pays: sortie,
    }),
  )
  await writeFile(
    join(DOSSIER, 'A-VERIFIER-PERIODES.md'),
    `# Périodes des pays : à vérifier\n\nÉcrit par \`npm run periodes\`. Les dates de \`periodes.yaml\` sont celles de l'histoire ; Wikidata en retient parfois d'autres (fondation officielle, traité, autre convention). Un écart n'est donc pas forcément une erreur.\n\n${aVerifier.join('\n') || 'Rien à signaler.'}\n`,
  )
  const sansResume = toutes.filter((p) => titreDe(p) && !textes.get(p.titreArticle)).length
  const sansCapitale = Object.values(sortie)
    .flat()
    .filter((p) => !p.capitales.length).length
  console.log(
    `${toutes.length} périodes écrites ; ${sansResume} sans résumé, ${sansCapitale} sans capitale ; ${aVerifier.length} points à vérifier.`,
  )
}

await preparer()

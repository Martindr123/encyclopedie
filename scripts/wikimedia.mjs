// Requests to Wikidata and Wikipedia, shared by the data scripts. Answers are
// kept in scripts/.cache/wikimedia/, so running a script again only asks for
// what is new. Delete that folder to refresh everything.

import { createHash } from 'node:crypto'
import { existsSync } from 'node:fs'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const CACHE = join(dirname(fileURLToPath(import.meta.url)), '.cache', 'wikimedia')

// Wikimedia asks automated clients to say who they are and to go slowly.
const ENTETES = { 'User-Agent': 'encyclopedie-app/0.1 (personal offline atlas)' }
const PAUSE_MS = 2000
// When Wikimedia says "too many requests", wait longer and longer before retrying.
const ATTENTES_S = [5, 15, 30, 60, 120, 120]

export const pause = (ms) => new Promise((r) => setTimeout(r, ms))

export async function demander(base, parametres) {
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

export const wikidata = (p) => demander('https://www.wikidata.org/w/api.php', p)
export const wikipedia = (p) => demander('https://fr.wikipedia.org/w/api.php', p)

/** Grouped query on Wikidata's query service. */
/**
 * A query to the Wikidata query service. With `essais`, gives up after that
 * many tries and returns null (for queries too heavy for the service, which
 * stops them after 60 seconds).
 */
export async function sparql(requete, essais = ATTENTES_S.length + 1) {
  const fichier = join(CACHE, createHash('sha1').update(requete).digest('hex') + '.json')
  if (existsSync(fichier)) return JSON.parse(await readFile(fichier, 'utf8'))
  for (const attente of [0, ...ATTENTES_S].slice(0, essais)) {
    await pause(attente ? attente * 1000 : PAUSE_MS)
    let reponse
    try {
      reponse = await fetch('https://query.wikidata.org/sparql', {
        method: 'POST',
        headers: {
          ...ENTETES,
          'Content-Type': 'application/x-www-form-urlencoded',
          Accept: 'application/sparql-results+json',
        },
        body: new URLSearchParams({ query: requete }),
      })
    } catch {
      continue
    }
    if (!reponse.ok) continue
    // Some labels hold raw control characters, which JSON does not allow.
    let json
    try {
      // eslint-disable-next-line no-control-regex -- removing those characters is the point
      json = JSON.parse((await reponse.text()).replace(/[\u0000-\u001f]+/g, ' '))
    } catch {
      continue
    }
    await mkdir(CACHE, { recursive: true })
    await writeFile(fichier, JSON.stringify(json))
    return json
  }
  if (essais <= ATTENTES_S.length) return null
  throw new Error('Le service de requêtes Wikidata ne répond pas')
}

export function paquets(liste, taille) {
  const resultat = []
  for (let i = 0; i < liste.length; i += taille) resultat.push(liste.slice(i, i + taille))
  return resultat
}

/** Wikidata entities by id, 50 per request. */
export async function entites(ids, props = 'claims|sitelinks|labels') {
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
export function annee(temps) {
  const m = temps?.match(/^([+-])(\d+)-/)
  if (!m) return undefined
  const a = Number(m[2])
  return a === 0 ? undefined : m[1] === '-' ? -a : a
}

export const valeur = (snak) => snak?.datavalue?.value
export const qualificatif = (declaration, p) =>
  annee(valeur(declaration.qualifiers?.[p]?.[0])?.time)

export function premiereAnnee(entite, p) {
  const declaration = entite.claims?.[p]?.find((d) => d.rank !== 'deprecated')
  return declaration ? annee(valeur(declaration.mainsnak)?.time) : undefined
}

export const libelle = (entite) => entite?.labels?.fr?.value ?? entite?.labels?.en?.value

export const urlArticle = (titre) =>
  `https://fr.wikipedia.org/wiki/${encodeURIComponent(titre.replaceAll(' ', '_'))}`

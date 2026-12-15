// One search for the whole app. Everything the app knows goes into a single
// index: my fiches, today's countries (also by their capital), the periods and
// events of the world timeline, the historical states, the colonies and
// protectorates of the country timelines, and the writers, thinkers, works and
// movements of the theme tabs (also by the titles of their works). A year
// ("1789", "500 av. J.-C.") is a result too.
//
// Each entry says where it leads (its destination). App.svelte decides how to
// get there from the current tab: stay in the tab when the result lives there,
// otherwise go to the tab where it lives best.
//
// Matching ignores accents, case and punctuation; every word typed must start
// a word of the name ("vic hug" finds Victor Hugo). Results are ranked by how
// well the name matches, then by importance.

import { COULEURS_TYPES } from '../fiches/couleurs'
import { LIBELLES_TYPES, type TypeFiche } from '../fiches/modele'
import type { DonneesFrise } from '../frise/modele'
import type { DonneesMonde } from '../monde/monde'
import type { Graphe } from '../notions/notions'
import { periodeNotion } from '../notions/notions'
import type { IdOnglet } from '../onglets/onglets'
import type { DonneesPeriodes } from '../pays/frise'
import { formaterAnnee } from '../temps/dates'
import { dates, roleDe, type DonneesTheme } from '../themes/modele'

/** Where a result leads. */
export type Destination =
  | { sorte: 'fiche'; id: string }
  /** A writer, thinker, work or movement, in the theme tabs that have it. */
  | { sorte: 'savoir'; id: string; onglets: IdOnglet[] }
  /** A period or an event of the world timeline. */
  | { sorte: 'monde'; id: string }
  /** A historical state (Wikidata). */
  | { sorte: 'etat'; id: string }
  /** Today's country (ISO code), possibly at a year of its timeline (a colony). */
  | { sorte: 'pays'; iso: string; annee?: number }
  | { sorte: 'annee'; annee: number }
  /** A new notion of mine, with this title. */
  | { sorte: 'creer'; titre: string }

/** Results are grouped by what they are, in this order when they score alike. */
export type Groupe = 'annee' | 'fiches' | 'pays' | 'histoire' | 'creer' | IdOnglet
export const NOMS_GROUPES: Record<string, string> = {
  annee: 'Année',
  fiches: 'Mes fiches',
  pays: 'Pays',
  histoire: 'Histoire',
  litterature: 'Littérature',
  philosophie: 'Philosophie et théologie',
  peinture: 'Peinture',
  sculpture: 'Sculpture',
  architecture: 'Architecture',
  musique: 'Musique',
  cinema: 'Cinéma',
  creer: 'Nouvelle notion',
}

interface Nom {
  /** Normalised (see normaliser). */
  texte: string
  /** Shown under the result when it was found by this name: "capitale : Tunis". */
  raison?: string
  /** A secondary name counts a little less than the title. */
  secondaire?: boolean
}

export interface Entree {
  /** Unique key (also used to remember recent results). */
  cle: string
  titre: string
  /** "Écrivain · 1802 – 1885" */
  detail: string
  couleur: string
  groupe: Groupe
  destination: Destination
  /** The notion's id in the graph, to link to it (absent for a year, a colony). */
  notion?: string
  noms: Nom[]
  /** Importance bonus (0 to 12): a major writer before a minor one. */
  poids: number
}

export interface Resultat {
  entree: Entree
  score: number
  /** Why it matched, when not by its title. */
  raison?: string
}

/** "L’Œuvre au noir" -> "l oeuvre au noir" */
export function normaliser(texte: string): string {
  return texte
    .toLowerCase()
    .replaceAll('œ', 'oe')
    .replaceAll('æ', 'ae')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
}

/** How well a normalised name matches a normalised query (0: not at all). */
export function correspondance(nom: string, requete: string): number {
  if (!requete) return 0
  if (nom === requete) return 100
  if (nom.startsWith(requete)) return 85
  const mots = nom.split(' ')
  const cherches = requete.split(' ')
  // Every word typed starts a word of the name; the last one may be unfinished.
  const libres = [...mots]
  const tousTrouves = cherches.every((c) => {
    const i = libres.findIndex((m) => m.startsWith(c))
    if (i < 0) return false
    libres.splice(i, 1)
    return true
  })
  if (tousTrouves) return mots[0].startsWith(cherches[0]) ? 75 : 70
  if (requete.length >= 3 && nom.includes(requete)) return 40
  return 0
}

/** "1789", "-500", "500 av. J.-C.", "500 av jc" -> the year. */
export function lireAnnee(requete: string): number | undefined {
  const m = normaliser(requete).match(/^(-?)(\d{1,4})( av( j c)?| bc)?$/)
  if (!m) return undefined
  const n = Number(m[2])
  if (requete.trim().startsWith('-') || m[3]) return n === 0 ? undefined : -n
  return n === 0 ? undefined : n
}

/** The search: best results first, at most `max`. */
export function chercher(index: Entree[], requete: string, max = 40): Resultat[] {
  const q = normaliser(requete)
  if (!q) return []
  const resultats: Resultat[] = []
  for (const entree of index) {
    let meilleur = 0
    let raison: string | undefined
    for (const nom of entree.noms) {
      const s = correspondance(nom.texte, q) * (nom.secondaire ? 0.9 : 1)
      if (s > meilleur) {
        meilleur = s
        raison = nom.raison
      }
    }
    if (!meilleur) continue
    // Short names first among equals: "Rome" before "Rome antique, ses provinces…".
    const longueur = Math.min(8, Math.max(0, entree.noms[0].texte.length - q.length) / 6)
    resultats.push({ entree, score: meilleur + entree.poids - longueur, raison })
  }
  const annee = lireAnnee(requete)
  const tries = resultats.sort(
    (a, b) => b.score - a.score || a.entree.titre.localeCompare(b.entree.titre, 'fr'),
  )
  const liste = tries.slice(0, max)
  if (annee !== undefined) {
    liste.unshift({
      entree: {
        cle: `annee:${annee}`,
        titre: `Aller en ${formaterAnnee(annee)}`,
        detail: 'Toutes les cartes et les frises à cette année',
        couleur: 'var(--accent)',
        groupe: 'annee',
        destination: { sorte: 'annee', annee },
        noms: [],
        poids: 0,
      },
      score: 200,
    })
  }
  return liste
}

/**
 * Results in groups, each group led by its best result, groups in the order
 * of their best result. At most `parGroupe` results in a group.
 */
export function grouper(resultats: Resultat[], parGroupe = 6) {
  const groupes = new Map<Groupe, Resultat[]>()
  for (const r of resultats) {
    const liste = groupes.get(r.entree.groupe) ?? []
    if (liste.length < parGroupe) liste.push(r)
    groupes.set(r.entree.groupe, liste)
  }
  return [...groupes].map(([groupe, liste]) => ({ groupe, nom: NOMS_GROUPES[groupe], liste }))
}

// --- Building the index -------------------------------------------------------

export interface DonneesRecherche {
  graphe: Graphe
  monde?: DonneesMonde
  frise?: DonneesFrise
  themes: DonneesTheme[]
  periodesPays?: DonneesPeriodes
  /** The current tab: an item two theme tabs share opens in this one if it can. */
  onglet: IdOnglet
}

const POIDS_NIVEAU = { 1: 10, 2: 5, 3: 1 } as const

const nom = (texte: string, raison?: string, secondaire = false): Nom => ({
  texte: normaliser(texte),
  ...(raison && { raison }),
  ...(secondaire && { secondaire }),
})

export function construireIndex(d: DonneesRecherche): Entree[] {
  const entrees: Entree[] = []

  // The theme tabs' items, by id: in which tabs, and which item.
  const parItem = new Map<string, { item: DonneesTheme['items'][number]; onglets: IdOnglet[] }>()
  for (const theme of d.themes) {
    for (const item of theme.items) {
      const deja = parItem.get(item.id)
      if (deja) deja.onglets.push(theme.id as IdOnglet)
      else parItem.set(item.id, { item, onglets: [theme.id as IdOnglet] })
    }
  }
  const periodes = new Map(d.frise?.periodes.map((p) => [p.id, p]))
  const evenements = new Map(d.frise?.evenements.map((e) => [e.id, e]))
  const paysParQ = new Map(d.monde?.pays.filter((p) => p.wikidata).map((p) => [p.wikidata!, p]))
  // A colony written in a country's timeline is found there, not as a bare state.
  const colonies = new Set(
    Object.values(d.periodesPays?.pays ?? {})
      .flat()
      .map((p) => p.wikidata)
      .filter(Boolean),
  )

  for (const n of d.graphe.notions) {
    const couleur = COULEURS_TYPES[n.type as TypeFiche] ?? 'var(--accent)'
    const quand = n.debut !== undefined ? periodeNotion(n) : ''
    const detail = (quoi: string, plus = quand) => [quoi, plus].filter(Boolean).join(' · ')
    const savoir = parItem.get(n.id)
    const pays = n.wikidata ? paysParQ.get(n.wikidata) : undefined

    if (n.origine === 'fiche') {
      entrees.push({
        cle: `fiche:${n.id}`,
        notion: n.id,
        titre: n.titre,
        detail: detail(`Ma fiche · ${LIBELLES_TYPES[n.type]}`),
        couleur,
        groupe: 'fiches',
        destination: { sorte: 'fiche', id: n.id },
        noms: [nom(n.titre)],
        poids: 12,
      })
    } else if (savoir) {
      const { item, onglets } = savoir
      const ici = onglets.includes(d.onglet) ? d.onglet : onglets[0]
      const theme = d.themes.find((t) => t.id === ici)!
      const auteur = item.auteur ? parItem.get(item.auteur)?.item : undefined
      entrees.push({
        cle: `savoir:${n.id}`,
        notion: n.id,
        titre: item.nom,
        detail: detail(
          auteur ? `${roleDe(item, theme)} de ${auteur.court ?? auteur.nom}` : roleDe(item, theme),
          dates(item),
        ),
        couleur,
        groupe: ici,
        destination: {
          sorte: 'savoir',
          id: n.id,
          onglets: [ici, ...onglets.filter((o) => o !== ici)],
        },
        noms: [
          nom(item.nom),
          ...(item.court ? [nom(item.court, undefined, true)] : []),
          // A work cited without its own entry is found through its author.
          ...(item.oeuvres ?? [])
            .filter((o) => !o.id)
            .map((o) => nom(o.titre, `œuvre : ${o.titre}`, true)),
        ],
        poids: POIDS_NIVEAU[item.niveau],
      })
    } else if (pays) {
      continue // today's country: indexed below, from the list of countries
    } else if (periodes.has(n.id) || evenements.has(n.id)) {
      const p = periodes.get(n.id)
      const e = evenements.get(n.id)
      entrees.push({
        cle: `monde:${n.id}`,
        notion: n.id,
        titre: n.titre,
        detail: detail(p ? (p.type === 'etat' ? 'État' : 'Période') : 'Événement'),
        couleur,
        groupe: 'histoire',
        destination: { sorte: 'monde', id: n.id },
        noms: [nom(n.titre), ...(p?.court ? [nom(p.court, undefined, true)] : [])],
        poids: POIDS_NIVEAU[(p ?? e)!.niveau],
      })
    } else if (n.type === 'etat' && !(n.wikidata && colonies.has(n.wikidata))) {
      entrees.push({
        cle: `etat:${n.id}`,
        notion: n.id,
        titre: n.titre,
        detail: detail('État'),
        couleur,
        groupe: 'histoire',
        destination: { sorte: 'etat', id: n.id },
        noms: [nom(n.titre)],
        poids: 0,
      })
    }
  }

  // Today's countries, also found by their capital.
  for (const pays of d.monde?.pays ?? []) {
    const n = pays.wikidata ? d.graphe.trouver(pays.wikidata) : undefined
    if (!n) continue
    entrees.push({
      cle: `pays:${pays.iso}`,
      notion: n.id,
      titre: pays.nom,
      detail: `Pays · capitale : ${pays.capitale.nom} · ${pays.continent}`,
      couleur: 'var(--accent)',
      groupe: 'pays',
      destination: { sorte: 'pays', iso: pays.iso },
      noms: [
        nom(pays.nom),
        ...(normaliser(n.titre) !== normaliser(pays.nom) ? [nom(n.titre, undefined, true)] : []),
        nom(pays.capitale.nom, `capitale : ${pays.capitale.nom}`, true),
      ],
      poids: 10,
    })
  }

  // The colonies, protectorates and mandates of the country timelines: they
  // open the country's timeline at their years.
  for (const [iso, liste] of Object.entries(d.periodesPays?.pays ?? {})) {
    const pays = d.monde?.pays.find((p) => p.iso === iso)
    if (!pays) continue
    for (const p of liste) {
      entrees.push({
        cle: `periode-pays:${iso}:${p.debut}`,
        titre: p.nom,
        detail: `${p.statut} · ${formaterAnnee(p.debut)} – ${formaterAnnee(p.fin)} · dans la frise : ${pays.nom}`,
        couleur: COULEURS_TYPES.etat,
        groupe: 'histoire',
        destination: { sorte: 'pays', iso, annee: Math.round((p.debut + p.fin) / 2) },
        noms: [nom(p.nom)],
        poids: 3,
      })
    }
  }
  return entrees
}

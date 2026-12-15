// A tab of knowledge (Littérature, Philosophie et théologie): its people, works,
// movements and events, written by hand in donnees/themes/<tab>/ and completed
// by scripts/preparer-themes.mjs with Wikidata (birth, death, places) and the
// Wikipedia introductions. The app reads donnees/themes/<tab>/<tab>.json, and
// the summaries (resumes.json) only when one is opened.
//
// A theme is drawn with the same timeline as the world: its lanes are
// families (French poetry, Greek philosophy…) instead of regions, its people and
// movements are bars, its works and events are diamonds.

import { bornes } from '../frise/contexte'
import type { DonneesFrise, Ere, EvenementMonde, PeriodeMonde } from '../frise/modele'
import { formaterAnnee } from '../temps/dates'
import type { Notion } from '../notions/notions'
import type { TypeFiche } from '../fiches/modele'

export type SorteItem = 'personne' | 'mouvement' | 'oeuvre' | 'evenement'

/** A place and a year from Wikidata (birth, death). */
export interface Etape {
  annee?: number
  lieu?: string
  coords?: [number, number]
}

/** A work, in the list of its author's works. */
export interface OeuvreCitee {
  titre: string
  annee: number
  fin?: number
  approx?: boolean
  /** Set when the work has its own entry in the theme (it opens). */
  id?: string
}

export interface ItemTheme {
  id: string
  nom: string
  /** Shorter name for the timeline ("Hugo"). */
  court?: string
  sorte: SorteItem
  /** Its lane. */
  couloir: string
  /** "Poète, romancier et dramaturge"; a person without one gets the lane's trade. */
  role?: string
  debut: number
  /** null: still living, or a movement still alive. */
  fin?: number | null
  approx?: boolean
  /** 1: seen on the whole timeline; 2 and 3: revealed by zooming in. */
  niveau: 1 | 2 | 3
  /** For a work: its author's id. */
  auteur?: string
  /** The movements it belongs to (ids of items of this theme). */
  courants?: string[]
  /** What to remember, in a few sentences. */
  essentiel?: string[]
  /** A work's summary, in one or two sentences (works shown on the timeline). */
  resume?: string
  oeuvres?: OeuvreCitee[]
  /** Where it took place, written by hand (a work, an event, a sage…). */
  lieu?: { nom: string; coords: [number, number] }
  naissance?: Etape
  mort?: Etape
  wikidata?: string
  article?: string
}

export interface Couloir {
  id: string
  nom: string
  couleur: string
  /** "Poète": the role of a person of this lane, when none is written. */
  metier?: string
}

export interface DonneesTheme {
  id: string
  nom: string
  description: string
  /** Years the timeline shows at first. */
  etendue: [number, number]
  metier: string
  sources: DonneesFrise['sources']
  eres: Ere[]
  couloirs: Couloir[]
  items: ItemTheme[]
}

export const LIBELLES_SORTES: Record<SorteItem, string> = {
  personne: 'Personne',
  mouvement: 'Courant',
  oeuvre: 'Œuvre',
  evenement: 'Événement',
}

const TYPES_NOTIONS: Record<SorteItem, TypeFiche> = {
  personne: 'personne',
  mouvement: 'mouvement',
  oeuvre: 'oeuvre',
  evenement: 'evenement',
}

/** A work or an event long enough to be a bar rather than a diamond (the Bible…). */
const DUREE_BARRE = 50

const enBarre = (i: ItemTheme) =>
  i.sorte === 'personne' ||
  i.sorte === 'mouvement' ||
  (i.fin != null && i.fin - i.debut >= DUREE_BARRE)

/** Where to place it on the map: where it happened, else where the person was born. */
export const coordsDe = (i: ItemTheme) => i.lieu?.coords ?? i.naissance?.coords

/** A person's role: written, or the trade of their lane. */
export function roleDe(i: ItemTheme, theme: DonneesTheme): string {
  if (i.role) return i.role
  if (i.sorte !== 'personne') return LIBELLES_SORTES[i.sorte]
  return theme.couloirs.find((c) => c.id === i.couloir)?.metier ?? theme.metier
}

/** The theme as timeline data: its lanes, its bars and its diamonds. */
export function friseDuTheme(theme: DonneesTheme): DonneesFrise {
  const periodes: PeriodeMonde[] = theme.items.filter(enBarre).map((i) => ({
    id: i.id,
    nom: i.nom,
    ...(i.court && { court: i.court }),
    type: i.sorte === 'personne' ? 'personne' : i.sorte === 'mouvement' ? 'mouvement' : 'oeuvre',
    region: i.couloir,
    debut: i.debut,
    fin: i.fin ?? null,
    approx: i.approx,
    niveau: i.niveau,
    essentiel: i.essentiel ?? (i.resume ? [i.resume] : []),
    wikidata: i.wikidata,
    article: i.article,
  }))
  const evenements: EvenementMonde[] = theme.items
    .filter((i) => !enBarre(i))
    .map((i) => ({
      id: i.id,
      nom: i.court ?? i.nom,
      debut: i.debut,
      ...(i.fin != null && { fin: i.fin }),
      approx: i.approx,
      region: i.couloir,
      niveau: i.niveau,
      resume: i.resume ?? i.essentiel?.[0],
      coords: coordsDe(i),
      wikidata: i.wikidata,
      article: i.article,
    }))
  return {
    sources: theme.sources,
    regions: theme.couloirs.map((c) => ({ id: c.id, nom: c.nom, couleur: c.couleur, zones: [] })),
    eres: theme.eres,
    periodes,
    evenements,
  }
}

/**
 * The theme's items as notions of the app's network: a work is linked to its
 * author ("auteurs"), a person or a work to its movements ("mouvements"), so
 * a movement lists its members and an author their works.
 */
export function notionsDuTheme(theme: DonneesTheme): Notion[] {
  return theme.items.map((i) => ({
    id: i.id,
    titre: i.nom,
    type: TYPES_NOTIONS[i.sorte],
    debut: i.debut,
    fin: i.fin ?? undefined,
    approx: i.approx,
    origine: 'reference',
    wikidata: i.wikidata,
    relations: [
      ...(i.auteur ? [{ type: 'auteurs' as const, vers: i.auteur }] : []),
      ...(i.courants ?? []).map((c) => ({ type: 'mouvements' as const, vers: c })),
    ],
  }))
}

/** Age reached (or today's age), for a person. */
export function age(i: ItemTheme, aujourdhui: number): number | undefined {
  if (i.sorte !== 'personne') return undefined
  const fin = i.fin === null ? aujourdhui : i.fin
  if (fin === undefined) return undefined
  return fin - i.debut - (i.debut < 0 && fin > 0 ? 1 : 0)
}

/** "1802 – 1885", "vers 1170", "1946 – aujourd'hui" (a living person). */
export function dates(i: Pick<ItemTheme, 'sorte' | 'debut' | 'fin' | 'approx'>): string {
  if (i.sorte === 'personne' && i.fin === null) {
    return `${i.approx ? 'vers ' : ''}${formaterAnnee(i.debut)} – aujourd'hui`
  }
  return bornes({ debut: i.debut, fin: i.fin, approx: i.approx })
}

/** The year at which to look at it on the map: a person in their prime, a work when written. */
export function anneeSurLaCarte(i: ItemTheme, aujourdhui: number): number {
  if (i.sorte === 'personne') {
    const a = i.debut + 40
    return Math.min(i.fin ?? aujourdhui, a === 0 ? 1 : a)
  }
  return i.debut
}

/**
 * The people of the theme who lived at the same time, the most important
 * first: those whose lives overlap it the longest.
 */
export function contemporains(i: ItemTheme, theme: DonneesTheme, nombre = 8): ItemTheme[] {
  if (i.sorte !== 'personne') return []
  const fin = i.fin ?? Infinity
  return theme.items
    .filter((j) => j.sorte === 'personne' && j.id !== i.id && j.niveau <= 2)
    .map((j) => ({ j, commun: Math.min(fin, j.fin ?? Infinity) - Math.max(i.debut, j.debut) }))
    .filter(({ commun }) => commun >= 15)
    .sort(
      (a, b) =>
        a.j.niveau - b.j.niveau || Math.abs(a.j.debut - i.debut) - Math.abs(b.j.debut - i.debut),
    )
    .slice(0, nombre)
    .map(({ j }) => j)
    .sort((a, b) => a.debut - b.debut)
}

/** On the map, an item shows like a fiche of this importance (1 to 5). */
export const IMPORTANCE_NIVEAUX = { 1: 5, 2: 4, 3: 3 } as const

/** Years an item stays on the map around its dates, by level. */
const MARGES_ITEMS = { 1: 25, 2: 15, 3: 8 } as const

/**
 * Opacity of an item on the map at a year: 1 during its life (or the year of
 * a work), fading at the edge of a short margin, undefined beyond.
 */
export function presenceItem(i: ItemTheme, annee: number, aujourdhui: number): number | undefined {
  const fin = i.fin === null ? aujourdhui : (i.fin ?? i.debut)
  const marge = MARGES_ITEMS[i.niveau]
  const distance = annee < i.debut ? i.debut - annee : annee > fin ? annee - fin : 0
  if (distance > marge) return undefined
  return 1 - 0.7 * (distance / marge)
}

/** Where an item's place lay in history (see App: the territory under it on the map). */
export interface LieuHistorique {
  /** "En 1802", "Aujourd'hui". */
  quand: string
  nom: string
  /** The notion to open (a state, a country), if the app knows it. */
  id?: string
  /** Year of the borders map it was read on. */
  carte?: number
}

/**
 * The place and year at which to look an item up on the borders map: a
 * person's birth (or the place written by hand, in their prime), a work's or
 * an event's place and year.
 */
export function lieuEtAnnee(
  i: ItemTheme,
  aujourdhui: number,
): { coords: [number, number]; annee: number; naissance: boolean } | undefined {
  if (i.lieu)
    return { coords: i.lieu.coords, annee: anneeSurLaCarte(i, aujourdhui), naissance: false }
  if (i.naissance?.coords) {
    return { coords: i.naissance.coords, annee: i.naissance.annee ?? i.debut, naissance: true }
  }
  return undefined
}

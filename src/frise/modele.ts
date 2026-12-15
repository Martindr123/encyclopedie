// The world timeline: periods (civilisations, states, eras) and events, written
// by hand in donnees/frise/ and completed by scripts/preparer-frise.mjs with
// Wikidata (rulers, capitals, events) and the border maps (where a period is
// largest). The app reads donnees/frise/frise.json.

/** [west, south, east, north], in degrees. */
export type Cadre = [number, number, number, number]

/** A lane of the timeline: a region of the world. */
export interface Region {
  id: string
  nom: string
  /** The lane's colour, readable in light and dark themes. */
  couleur: string
  /** Where the region is on the map, to place my fiches in their lane. */
  zones: Cadre[]
}

/** A conventional era (Antiquité, Moyen Âge…), with its parts. */
export interface Ere {
  nom: string
  debut: number
  fin?: number
  parties?: Ere[]
}

export interface Souverain {
  nom: string
  debut: number
  fin?: number
}

/** An event linked to a period on Wikidata. */
export interface FaitWikidata {
  nom: string
  annee: number
  wikidata: string
}

export interface CapitalePeriode {
  nom: string
  coords?: [number, number]
  debut?: number
  fin?: number
}

/** 'personne', 'mouvement' and 'oeuvre': the bars of a theme's timeline (themes/modele.ts). */
export type TypePeriode = 'etat' | 'civilisation' | 'periode' | 'personne' | 'mouvement' | 'oeuvre'

export interface PeriodeMonde {
  id: string
  nom: string
  /** Shorter name for the bar, when the full one is long. */
  court?: string
  type: TypePeriode
  region: string
  debut: number
  /** null: still today. */
  fin: number | null
  approx?: boolean
  /** 1: seen on the whole timeline; 2 and 3: revealed by zooming in. */
  niveau: 1 | 2 | 3
  /** The larger period it is part of (replaced by its parts when zooming in). */
  parent?: string
  /** The period it continues, drawn on the same line when possible. */
  suite?: string
  /** What to remember, in a few sentences. */
  essentiel: string[]
  wikidata?: string
  article?: string
  capitales?: CapitalePeriode[]
  souverains?: Souverain[]
  evenements?: FaitWikidata[]
  /** The snapshot of the border maps where it is largest, and its frame. */
  carte?: { annee: number; zone: Cadre }
}

export interface EvenementMonde {
  id: string
  nom: string
  debut: number
  fin?: number
  approx?: boolean
  region: string
  niveau: 1 | 2 | 3
  resume?: string
  coords?: [number, number]
  wikidata?: string
  article?: string
}

export interface DonneesFrise {
  sources: {
    redaction: string
    wikidata: { lien: string; licence: string }
    wikipedia: { lien: string; licence: string }
  }
  regions: Region[]
  /** Order in which region zones are tested to place a point (they overlap). */
  ordreZones?: string[]
  eres: Ere[]
  periodes: PeriodeMonde[]
  evenements: EvenementMonde[]
}

/** One of my fiches on the timeline, in the lane of its place. */
export interface MarqueFiche {
  id: string
  titre: string
  couleur: string
  debut: number
  fin?: number
  region: string
}

export const LIBELLES_PERIODES: Record<TypePeriode, string> = {
  etat: 'État',
  civilisation: 'Civilisation',
  periode: 'Période',
  personne: 'Personne',
  mouvement: 'Courant',
  oeuvre: 'Œuvre',
}

/** Where a point lies: the lane of its region, or undefined (in the ocean…). */
export function regionDe(donnees: DonneesFrise, [lon, lat]: [number, number]) {
  const ordre = donnees.ordreZones ?? donnees.regions.map((r) => r.id)
  return ordre
    .map((id) => donnees.regions.find((r) => r.id === id))
    .find((r) => r?.zones.some(([o, s, e, n]) => lon >= o && lon <= e && lat >= s && lat <= n))?.id
}

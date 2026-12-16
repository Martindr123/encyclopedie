// Today's countries and capitals, prepared by scripts/preparer-monde.mjs from
// Natural Earth (public domain).

export type Continent =
  'Afrique' | 'Amérique du Nord' | 'Amérique du Sud' | 'Asie' | 'Europe' | 'Océanie'

export const CONTINENTS: Continent[] = [
  'Afrique',
  'Amérique du Nord',
  'Amérique du Sud',
  'Asie',
  'Europe',
  'Océanie',
]

export interface Pays {
  /** Natural Earth code, close to ISO 3166 (e.g. "FRA"). */
  iso: string
  nom: string
  continent: Continent
  capitale: { nom: string; coords: [number, number]; wikidata: string | null }
  wikidata: string | null
  /** Where its name is written on the map. */
  etiquette?: [number, number]
}

export interface DonneesMonde {
  source: string
  pays: Pays[]
}

/** One of the main cities of a country (scripts/preparer-villes.mjs). */
export interface Ville {
  nom: string
  coords: [number, number]
  /** Inhabitants of the urban area. */
  population: number
}

export interface DonneesVilles {
  source: string
  /** By country code, the largest first; the capital is not included. */
  villes: Record<string, Ville[]>
}

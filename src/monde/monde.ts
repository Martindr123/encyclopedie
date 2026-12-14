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
}

export interface DonneesMonde {
  source: string
  pays: Pays[]
}

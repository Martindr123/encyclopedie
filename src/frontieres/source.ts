// A border source is an interchangeable layer: the map only talks to this
// interface, so another dataset (e.g. OpenHistoricalMap) can be plugged in later.

import type { Instantane } from './instantanes'

export interface Credit {
  nom: string
  lien: string
  licence: string
}

export interface SourceFrontieres {
  id: string
  credit: Credit
  /** All snapshots, sorted by year. */
  chargerInstantanes(): Promise<Instantane[]>
  /** URL of the GeoJSON file of a snapshot. */
  url(instantane: Instantane): string
}

/**
 * Properties of every territory, whatever the source:
 * - nom: name of the territory (null for unclaimed land)
 * - souverain: power ruling it, when different from its own name
 * - ensemble: larger cultural area it belongs to
 * - precision: 1 approximate, 2 moderately precise, 3 set by international law
 * - teinte: colour index, stable over time for the same state
 */
export interface Territoire {
  nom: string | null
  souverain: string | null
  ensemble: string | null
  precision: 1 | 2 | 3
  teinte: number
  /** Today's countries only: ISO code of a state (null for a dependency). */
  iso?: string | null
  /** Today's countries only: Wikidata identifier. */
  wikidata?: string | null
}

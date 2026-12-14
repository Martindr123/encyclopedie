// Borders shown in the History tab: the snapshots of historical-basemaps up to
// 2012, then today's countries from Natural Earth (scripts/preparer-monde.mjs).

import { historicalBasemaps } from './historicalBasemaps'
import type { SourceFrontieres } from './source'

/** From this year on, the map shows today's borders. */
export const DEBUT_MONDE_ACTUEL = 2013

export const frontieresHistoire: SourceFrontieres = {
  ...historicalBasemaps,
  async chargerInstantanes() {
    const historiques = await historicalBasemaps.chargerInstantanes()
    return [
      ...historiques.filter((i) => i.annee < DEBUT_MONDE_ACTUEL),
      { annee: DEBUT_MONDE_ACTUEL, fichier: 'monde/pays.geojson', libelle: 'actuelles' },
    ]
  },
}

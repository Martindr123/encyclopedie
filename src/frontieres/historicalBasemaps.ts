import type { Instantane } from './instantanes'
import type { SourceFrontieres } from './source'

// Files prepared by scripts/preparer-donnees.mjs and served from donnees/.
const BASE = `${import.meta.env.BASE_URL}donnees/`

export const historicalBasemaps: SourceFrontieres = {
  id: 'historical-basemaps',
  credit: {
    nom: 'historical-basemaps',
    lien: 'https://github.com/aourednik/historical-basemaps',
    licence: 'GPL-3.0',
  },
  async chargerInstantanes() {
    const reponse = await fetch(`${BASE}frontieres/index.json`)
    const { instantanes } = (await reponse.json()) as { instantanes: Instantane[] }
    return instantanes.toSorted((a, b) => a.annee - b.annee)
  },
  url(instantane) {
    return `${BASE}${instantane.fichier}`
  },
}

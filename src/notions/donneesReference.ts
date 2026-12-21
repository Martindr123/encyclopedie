// The reference data of the app (borders, today's world, the world timeline,
// the theme tabs), read from donnees/ at build time and in the tests. Shared by
// the catalogue (catalogue.json) and the check of the links of contenu/.

import type { DonneesFrise } from '../frise/modele'
import type { DonneesMonde } from '../monde/monde'
import { ONGLETS_THEMES } from '../onglets/onglets'
import type { DonneesTerritoires } from '../territoires/territoires'
import type { DonneesTheme } from '../themes/modele'

export interface DonneesReference {
  territoires: DonneesTerritoires
  monde: DonneesMonde
  frise: DonneesFrise
  themes: DonneesTheme[]
}

/** @param lire reads a JSON file of the project, by its path from the root */
export function lireDonneesReference(lire: (chemin: string) => unknown): DonneesReference {
  return {
    territoires: lire('donnees/territoires/territoires.json') as DonneesTerritoires,
    monde: lire('donnees/monde/pays.json') as DonneesMonde,
    frise: lire('donnees/frise/frise.json') as DonneesFrise,
    themes: ONGLETS_THEMES.map((id) => lire(`donnees/themes/${id}/${id}.json`) as DonneesTheme),
  }
}

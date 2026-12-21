// Checks that hold across fiches: unique ids and links that lead somewhere
// (another fiche, a notion of the app, or a Wikidata id such as Q142).

import { liensSortants } from './liens'
import type { FicheIndex } from './modele'

/** @param autres ids of the app's own notions (states, people, works…), also valid targets */
export function verifierEnsemble(
  fiches: FicheIndex[],
  autres: ReadonlySet<string> = new Set(),
): string[] {
  const erreurs: string[] = []
  const ids = new Set<string>()
  for (const f of fiches) {
    if (ids.has(f.id)) erreurs.push(`id en double : ${f.id}`)
    ids.add(f.id)
  }
  for (const f of fiches) {
    for (const cible of liensSortants(f)) {
      if (!ids.has(cible) && !autres.has(cible) && !/^Q\d+$/.test(cible))
        erreurs.push(`${f.id} : lien vers « ${cible} », fiche introuvable`)
    }
  }
  return erreurs
}

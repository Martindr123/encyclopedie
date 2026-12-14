// Checks that hold across fiches: unique ids and links that lead somewhere.

import { liensSortants } from './liens'
import type { FicheIndex } from './modele'

export function verifierEnsemble(fiches: FicheIndex[]): string[] {
  const erreurs: string[] = []
  const ids = new Set<string>()
  for (const f of fiches) {
    if (ids.has(f.id)) erreurs.push(`id en double : ${f.id}`)
    ids.add(f.id)
  }
  for (const f of fiches) {
    for (const cible of liensSortants(f)) {
      if (!ids.has(cible)) erreurs.push(`${f.id} : lien vers « ${cible} », fiche introuvable`)
    }
  }
  return erreurs
}

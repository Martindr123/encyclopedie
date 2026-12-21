// My notes on another notion: a fiche with `notes-sur: [cible]` (what I read,
// saw or visited, and what I kept from it) is folded into its target, under
// "Mes notes", instead of being a notion of its own on the map, the timelines
// and in the search.

import type { FicheIndex } from '../fiches/modele'

/** The notion these notes are about, if the fiche is notes on another notion. */
export function cibleDesNotes(f: Pick<FicheIndex, 'id' | 'relations'>): string | undefined {
  const cible = f.relations.find((r) => r.type === 'notes-sur')?.vers
  return cible && cible !== f.id ? cible : undefined
}

/**
 * For each notion, my notes on it. Only notes whose target exists (one of
 * `existe`) are folded; the others stay notions of their own.
 */
export function notesParCible(
  fiches: FicheIndex[],
  existe: (id: string) => boolean,
): Map<string, FicheIndex[]> {
  const parCible = new Map<string, FicheIndex[]>()
  for (const f of fiches) {
    if (f.masque) continue
    const cible = cibleDesNotes(f)
    if (!cible || !existe(cible)) continue
    parCible.set(cible, [...(parCible.get(cible) ?? []), f])
  }
  return parCible
}

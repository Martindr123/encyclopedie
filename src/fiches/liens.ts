import type { Fiche } from './modele'

// Obsidian-style internal links: [[id]], [[id|shown text]], [[id#section]].
export const MOTIF_LIEN = /\[\[([^\]|#]+)(?:#[^\]|]*)?(?:\|([^\]]+))?\]\]/g

/** Ids of the fiches linked from the body text. */
export function liensDuCorps(corps: string): string[] {
  return [...corps.matchAll(MOTIF_LIEN)].map((m) => m[1].trim())
}

/** All fiches a fiche points to: header links and body links, without duplicates. */
export function liensSortants(fiche: Fiche): string[] {
  return [...new Set([...fiche.liens, ...liensDuCorps(fiche.corps)])].filter(
    (id) => id !== fiche.id,
  )
}

/** Backlinks: for each fiche id, the ids of the fiches that cite it. */
export function calculerRetroliens(fiches: Fiche[]): Map<string, string[]> {
  const retroliens = new Map<string, string[]>()
  for (const fiche of fiches) {
    for (const cible of liensSortants(fiche)) {
      const liste = retroliens.get(cible) ?? []
      liste.push(fiche.id)
      retroliens.set(cible, liste)
    }
  }
  return retroliens
}
